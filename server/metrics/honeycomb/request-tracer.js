import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';

export class RequestTracer extends Tracer {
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
    }

    finish(response, error) {
        if (response) {
            this.addResponse(response);
        }
        super.finish(error);
    }
}
