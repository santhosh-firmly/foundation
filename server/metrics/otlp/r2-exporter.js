const encoder = new TextEncoder();

export class R2Exporter {
    constructor(env, serviceName, logger) {
        this.env = env;
        this.serviceName = serviceName || 'backend';
        this.logger = logger;
    }

    async export(items, resultCallback) {
        try {
            const spans = items.map((span) => ({
                traceId: span.spanContext().traceId,
                spanId: span.spanContext().spanId,
                parentSpanId: span.parentSpanId,
                name: span.name,
                kind: span.kind,
                startTime: span.startTime,
                endTime: span.endTime,
                status: span.status,
                attributes: span.attributes,
                events: span.events,
                links: span.links,
            }));

            // Generate a unique filename using timestamp and trace ID of first span
            const timestamp = new Date().toISOString();
            const filename = `${this.serviceName}/traces/${timestamp}-${spans[0]?.traceId || 'unknown'}.log.gz`;

            let drained = false;

            const inputStream = new ReadableStream({
                count: 0,
                pull(controller) {
                    if (!drained) {
                        controller.enqueue(encoder.encode(JSON.stringify(spans)));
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

            // Upload to R2
            await this.env.events_bucket.put(`${filename}`, output);

            resultCallback({ code: 0 }); // ExportResultCode.SUCCESS = 0
        } catch (e) {
            this.logger.error('Error exporting spans to R2:', e);
            resultCallback({ code: 1 }); // ExportResultCode.FAILED = 1
        }
    }

    async shutdown() {
        // Clean up R2 client if needed
        if (this.r2Client?.destroy) {
            await this.r2Client.destroy();
        }
    }
}
