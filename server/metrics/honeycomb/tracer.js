/* eslint-disable no-console */
import sleep from '../../../utils/sleep.js';
import { parentSpanStore } from '../../stores.js';
import { postAnalyticsEvent } from '../analytics.js';

import { Span } from './span.js';

const HONEYCOMB_MAX_RETRY = 5;
const HONEY_RETRY_SLEEP_TIME = 1500;
const sendBatchToQueue = false;
let folder = 'unknown';
const encoder = new TextEncoder();

export class Tracer extends Span {
    sampleRate;

    constructor(init, config) {
        super(init, config);
        this.addData(config.data);
        this.waitUntilTasks = [];
        postAnalyticsEvent('trace-span-start', {
            ...this.eventMeta,
        });
    }

    wrapConsole(logFunc) {
        const me = this;
        const original = console[logFunc].bind(console);
        // save the original log function for logging without generating span logs
        globalThis.originalConsole = globalThis.originalConsole || {};
        globalThis.originalConsole[logFunc] = globalThis.originalConsole[logFunc] || console[logFunc].bind(console);
        return (...args) => {
            original(...args);
            me.log(args);
        };
    }

    unwrapConsole() {
        console.log = globalThis.originalConsole.log;
        console.info = globalThis.originalConsole.info;
        console.debug = globalThis.originalConsole.debug;
        console.warn = globalThis.originalConsole.warn;
        console.error = globalThis.originalConsole.error;
        globalThis.isConsoleWrapped = false;
    }

    addLogTracer() {
        if (!this.log) {
            return;
        }

        // Check if console is already wrapped
        if (globalThis.isConsoleWrapped) {
            return;
        }

        console.log = this.wrapConsole('log');
        console.info = this.wrapConsole('info');
        console.debug = this.wrapConsole('debug');
        console.warn = this.wrapConsole('warn');
        console.error = this.wrapConsole('error');

        // Mark console as wrapped
        globalThis.isConsoleWrapped = true;
    }

    getTimestamp() {
        return this.eventMeta.timestamp;
    }

    getTraceId() {
        return this.eventMeta.trace?.trace_id;
    }

    async processEvents(env, events, useQueue) {
        try {
            if (useQueue) {
                const eventStringify = JSON.stringify({ events });
                return env?.events_backend?.send?.(eventStringify);
            }

            return await this.sendEventsToR2(env, { events });
        } catch (error) {
            console.error(`Failed sending events `, error);
            throw error;
        }
    }

    async sendEvents(excludeSpans, env) {
        const sampleRate = this.getSampleRate(this.data);
        if (sampleRate >= 1 && Math.random() < 1 / sampleRate) {
            const events = this.toHoneycombEvents().filter((event) => (excludeSpans ? !excludeSpans.includes(event.name) : true));
            await Promise.allSettled([this.processEvents(env, events, sendBatchToQueue), this.sendBatch(events, sampleRate)]);
        }
    }

    addTask(task) {
        if (!this.waitUntilSpan) {
            this.waitUntilSpan = this.startChildSpan('wait-until', this.serviceName);
        }
        parentSpanStore.run(this.waitUntilSpan, async () => {
            this.waitUntilTasks.push(task());
        });
    }

    async executeWaitUntil(env) {
        if (this.waitUntilSpan) {
            try {
                const promiseStatus = await Promise.allSettled(this.waitUntilTasks);
                this.waitUntilSpan.addData({ promise_status: promiseStatus });
                const error = promiseStatus.find((p) => p.status === 'rejected');
                if (error) {
                    this.waitUntilSpan.addData({ exception: true, wait_until_exception: `${error.reason}` });
                    if (error.reason?.stack) {
                        this.waitUntilSpan.addData({ stacktrace: error.reason.stack });
                    }
                }
            } finally {
                this.waitUntilSpan.finish();
            }
        }
        return this.sendEvents(null, env);
    }

    finish(error = this.error) {
        super.finish();

        if (error) {
            this.addData({ exception: true, response_exception: JSON.stringify(error, Object.getOwnPropertyNames(error)) });
            if (error.stack) {
                this.addData({ stacktrace: error.stack });
            }
        }
    }

    setSampleRate(sampleRate) {
        this.sampleRate = sampleRate;
    }

    async sendBatch(events, sampleRate) {
        const url = `https://api.honeycomb.io/1/batch/${encodeURIComponent(this.config.dataset)}`;
        const body = events.map((event) => ({
            sampleRate,
            time: new Date(event.timestamp).toISOString(),
            data: event,
        }));

        const params = {
            method: 'POST',
            body: JSON.stringify(body),
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Honeycomb-Team': this.config.apiKey,
            },
        };

        let retryCount = 1;
        let response;
        do {
            response = await fetch(url, params);
            if (!response.ok) {
                console.warn('Failed to push events to honeycomb', response.status, retryCount);

                await sleep(HONEY_RETRY_SLEEP_TIME * retryCount); // Linear backoff
            } else {
                console.info('Events sent to honeycomb', response.status, await response.text());
            }
        } while (!response.ok && retryCount++ < HONEYCOMB_MAX_RETRY);
    }

    getSampleRate(data) {
        if (this.sampleRate !== undefined) {
            return this.sampleRate;
        }
        const sampleRates = this.config.sampleRates || {};
        if (typeof sampleRates === 'function') {
            return sampleRates(data);
        }
        if (typeof data.response === 'object' && typeof data.response.status === 'number') {
            const key = `${data.response.status.toString()[0]}xx`;
            return sampleRates[key] || 1;
        }
        return sampleRates.exception || 1;
    }

    setFolder(batch) {
        const service = batch?.events[0]?.service;
        let serviceName;
        if (service?.name) {
            switch (service.name) {
                case 'vault-messenger':
                    serviceName = 'vault';
                    break;
                case 'domains-unbound-edge':
                    serviceName = 'unbound';
                    break;
                case 'durable-objects':
                    serviceName = 'durable';
                    break;
                case 'domains-edge':
                    serviceName = 'domains';
                    break;
                default: {
                    const regexQueue = /(.*)-service/;
                    [, serviceName] = service.name.match(regexQueue);
                }
            }
            folder = `backend-events/${serviceName}`;
        } else if (batch?.events[0]?.app_name) {
            folder = 'events';
        } else {
            throw new Error(`Unexpected queue name pattern`);
        }
        return folder;
    }

    async sendEventsToR2(env, batch) {
        if (env?.FIRMLY_ENV === 'local') {
            return;
        }

        folder = this.setFolder(batch);
        let drained = false;

        const inputStream = new ReadableStream({
            count: 0,
            pull(controller) {
                if (!drained) {
                    controller.enqueue(encoder.encode(JSON.stringify(batch)));
                    drained = true;
                } else {
                    controller.close();
                }
            },
        });

        let output = [];
        const arrayCollector = new WritableStream({
            output: [],
            totalSize: 0,
            write(value) {
                this.output.push(value);
                this.totalSize += value.byteLength;
            },
            close() {
                const concatenated = new Uint8Array(this.totalSize);
                let offset = 0;
                for (const array of this.output) {
                    concatenated.set(array, offset);
                    offset += array.byteLength;
                }

                output = concatenated;
                return true;
            },
        });

        await inputStream.pipeThrough(new CompressionStream('gzip')).pipeTo(arrayCollector);

        const logCreationTimestamp = new Date().toISOString();
        const logCreationDay = logCreationTimestamp.split('T')[0];
        await env.events_bucket.put(`${folder}/${logCreationDay}/${logCreationTimestamp}.log.gz`, output);

        console.info('Events sent to R2');
    }
}
