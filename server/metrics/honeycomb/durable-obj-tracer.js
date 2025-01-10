import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';
import { postAnalyticsEvent } from '../analytics.js';

export class DurableObjectTracer extends Tracer {
    constructor(request, config, name, id) {
        super(
            {
                name: name || 'durable_object_request',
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
        this.addData({ durable_object_id: id });
        this.durable_object_id = id;
    }

    startChildSpan(name, serviceName) {
        const childspan = super.startChildSpan(name, serviceName);
        childspan.addData({ durable_object_id: this.durable_object_id });
        return childspan;
    }

    finish(response, error) {
        if (response) {
            this.addResponse(response);
        }
        super.finish(error);
    }
}
