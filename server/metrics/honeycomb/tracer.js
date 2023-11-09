import { Span } from './span.js';
import sleep from '../../../utils/sleep.js';

const HONEYCOMB_MAX_RETRY = 5;
const HONEY_RETRY_SLEEP_TIME = 1500;

export class Tracer extends Span {
    sampleRate;

    constructor(init, config) {
        super(init, config);
        this.addData(config.data);
        this.waitUntilTasks = [];
    }

    getTimestamp() {
        return this.eventMeta.timestamp;
    }

    getTraceId() {
        return this.eventMeta.trace?.trace_id;
    }

    async processEvents(env, events) {
        const eventStringify = JSON.stringify({ events });
        try {
            return env.events_backend?.send?.(eventStringify);
        } catch (error) {
            // eslint-disable-next-line no-console
            console.error('Failed sending events to the queue: ', error);
            throw error;
        }
    }

    async sendEvents(excludeSpans, env) {
        const sampleRate = this.getSampleRate(this.data);
        if (sampleRate >= 1 && Math.random() < 1 / sampleRate) {
            const events = this.toHoneycombEvents().filter((event) => (excludeSpans ? !excludeSpans.includes(event.name) : true));
            await Promise.allSettled([this.processEvents(env, events), this.sendBatch(events, sampleRate)]);
        }
    }

    addTask(task) {
        if (!this.waitUntilSpan) {
            this.waitUntilSpan = this.startChildSpan('wait-until', this.serviceName);
        }
        this.waitUntilTasks.push(task);
    }

    async executeWaitUntil(env) {
        if (this.waitUntilSpan) {
            try {
                await Promise.allSettled(this.waitUntilTasks);
            } finally {
                this.waitUntilSpan.finish();
            }
        }
        return this.sendEvents(null, env);
    }

    setError(error) {
        this.error = error;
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
            // eslint-disable-next-line no-await-in-loop
            response = await fetch(url, params);
            if (!response.ok) {
                // eslint-disable-next-line no-console
                console.warn('Failed to push events to honeycomb', response.status, retryCount);
                // eslint-disable-next-line no-await-in-loop
                await sleep(HONEY_RETRY_SLEEP_TIME * retryCount); // Linear backoff
            } else {
                // eslint-disable-next-line no-await-in-loop,no-console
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
}
