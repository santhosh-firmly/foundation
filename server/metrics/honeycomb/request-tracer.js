import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';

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
        this.addRequest(request);
    }

    async finish(response, error) {
        if (response) {
            await this.addResponse(response);
        }
        super.finish(error);
    }
}
