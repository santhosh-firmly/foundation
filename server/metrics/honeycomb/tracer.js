import { Span } from './span.js';
import { TraceContext } from './trace-context.js';

export class Tracer extends Span {
    sampleRate;

    constructor(request, config) {
        super(
            {
                name: 'request',
                trace_context: TraceContext.newTraceContext(request),
                service: {
                    name: config.serviceName,
                },
            }, config,
        );
        this.addRequest(request);
        this.addData(config.data);
        this.waitUntilTasks = [];
    }

    async sendEvents(excludeSpans) {
        const sampleRate = this.getSampleRate(this.data);
        if (sampleRate >= 1 && Math.random() < 1 / sampleRate) {
            const events = this.toHoneycombEvents().filter((event) => (excludeSpans ? !excludeSpans.includes(event.name) : true));
            await this.sendBatch(events, sampleRate);
        }
    }

    addTask(task) {
        if (!this.waitUntilSpan) {
            this.waitUntilSpan = this.startChildSpan('waitUntil', this.serviceName);
        }
        this.waitUntilTasks.push(task);
    }

    async executeWaitUntil() {
        if (this.waitUntilSpan) {
            try {
                await Promise.allSettled(this.waitUntilTasks);
            } finally {
                this.waitUntilSpan.finish();
            }
        }
        this.sendEvents();
    }

    setError(error) {
        this.error = error;
    }

    finishResponse(response, error) {
        if (response) {
            this.addResponse(response);
        }
        this.finish(error);
    }

    finish(error = this.error) {
        super.finish();

        if (error) {
            this.addData({ exception: true, responseException: JSON.stringify(error, Object.getOwnPropertyNames(error)) });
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
        await fetch(url, params);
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
