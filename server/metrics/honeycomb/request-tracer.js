import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';
import { postAnalyticsEvent } from '../analytics.js';

export class RequestTracer extends Tracer {
    constructor(request, config, name) {
        super(
            {
                name: name || 'request',
                trace_context: TraceContext.newTraceContext(request),
                service: {
                    name: config.serviceName,
                },
            },
            config,
        );
        postAnalyticsEvent('trace-span-start', {
            ...this.eventMeta,
        });
        this.addRequest(request);
    }

    finish(response, error) {
        if (response) {
            this.addResponse(response);
        }
        super.finish(error);
    }
}
