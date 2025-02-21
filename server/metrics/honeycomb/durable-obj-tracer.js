import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';

export class DurableObjectTracer extends Tracer {
    constructor(request, config, name, id, traceContext) {
        super(
            {
                name: name || 'durable-object-request',
                trace_context: traceContext || TraceContext.newTraceContext(request),
                service: {
                    name: config.serviceName,
                },
            },
            config,
        );

        if (request) {
            this.addRequest(request);
        }
        this.addData({ durable_object: { id: id.toString(), name: id.name } });
    }

    finish(response, error) {
        if (response) {
            this.addResponse(response);
        }
        super.finish(error);
    }
}
