import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';

export class CronTracer extends Tracer {
    constructor(event, config) {
        super(
            {
                name: 'cron-event',
                trace_context: TraceContext.newTraceContext(event),
                service: {
                    name: config.serviceName,
                },
            },
            config,
        );

        this.addData({
            schedule: event.cron,
            event_type: event.type,
            scheduled_time: event.scheduledTime,
        });
    }
}
