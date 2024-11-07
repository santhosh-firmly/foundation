export class ConsoleExporter {
    constructor(config = {}) {
      this.prettyPrint = config.prettyPrint ?? true;
    }
  
    export(items, resultCallback) {
      try {
        const spans = items.map(span => ({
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
  
        if (this.prettyPrint) {
          console.log('Exported spans:', JSON.stringify(spans, null, 2));
        } else {
          console.log('Exported spans:', spans);
        }
  
        resultCallback({ code: 0 }); // ExportResultCode.SUCCESS = 0
      } catch (e) {
        console.error('Error exporting spans:', e);
        resultCallback({ code: 1 }); // ExportResultCode.FAILED = 1
      }
    }
  
    async shutdown() {
      // Nothing to clean up
    }
}