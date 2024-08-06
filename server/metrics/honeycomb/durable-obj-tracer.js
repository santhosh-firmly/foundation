import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';

export class DurableObjectTracer extends Tracer {
    constructor(request, config, name, id) {
        super(
            {
                name: name || 'durable_object_request',
                trace_context: TraceContext.newTraceContext(request),
                service: {
                    name: config.serviceName,
                },
                durable_object_id: id
            },
            config,
        );
        this.addRequest(request);
    }

    finish(response, error) {
        if (response) {
            this.addResponse(response);
        }
        super.finish(error);
    }
}
