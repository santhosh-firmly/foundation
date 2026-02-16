import { TraceContext } from './trace-context.js';
import { Tracer } from './tracer.js';
import {
    buildIncomingRequestEntry,
    buildFinalResponseEntry,
    R2_DEBUG_DEFAULT_MAX_ENTRIES,
    R2_DEBUG_DEFAULT_MAX_RESP_BODY,
} from './r2-debug.js';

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
        /** @type {object[]} R2 debug trace buffer (incoming + external calls + final response) */
        this.debugBuffer = [];
        /** @type {boolean} Set when any external call fails (triggers error logging if TTL valid) */
        this.r2CaptureNeeded = false;
        /** @type {{ errorLoggingEnabled?: boolean, allTrafficLoggingUntil?: string, maxBufferEntries?: number, maxRequestBodyBytes?: number, maxResponseBodyBytes?: number }|null} Set by handler from store_info */
        this.r2Config = null;
    }

    markR2CaptureNeeded() {
        this.r2CaptureNeeded = true;
    }

    /** Max buffer entries from config or default; once buffer reaches this, no more entries are added. */
    getR2MaxBufferEntries() {
        const n = this.r2Config?.maxBufferEntries;
        return typeof n === 'number' && n > 0 ? n : R2_DEBUG_DEFAULT_MAX_ENTRIES;
    }

    /** True if we should add another external call entry (reserves one slot for final response). */
    shouldBufferNextExternalCall() {
        const max = this.getR2MaxBufferEntries();
        return Array.isArray(this.debugBuffer) && this.debugBuffer.length < max - 1;
    }

    /** Push an external-call entry; only adds when under limit (one slot reserved for final). */
    pushToDebugBuffer(entry) {
        if (Array.isArray(this.debugBuffer) && this.shouldBufferNextExternalCall()) {
            this.debugBuffer.push(entry);
        }
    }

    /** Append the final response entry; always added so the trace has incoming + externals + final. */
    pushFinalResponseToDebugBuffer(entry) {
        if (Array.isArray(this.debugBuffer)) {
            this.debugBuffer.push(entry);
        }
    }

    /**
     * Initialize R2 debug buffer with the incoming request entry. Call with request.clone() so handler can still read body.
     * @param {Request} request - Incoming request (use clone)
     */
    async initDebugBuffer(request) {
        if (!request) return;
        try {
            const traceId = this.getTraceId();
            const entry = await buildIncomingRequestEntry(request, traceId);
            this.debugBuffer = [entry];
        } catch (e) {
            this.debugBuffer = [];
        }
    }

    async finish(response, error) {
        if (response && Array.isArray(this.debugBuffer) && this.debugBuffer.length > 0) {
            try {
                const traceId = this.getTraceId();
                const maxResp = this.r2Config?.maxResponseBodyBytes ?? R2_DEBUG_DEFAULT_MAX_RESP_BODY;
                const finalEntry = await buildFinalResponseEntry(response, traceId, maxResp);
                this.pushFinalResponseToDebugBuffer(finalEntry);
            } catch (_) {
                // non-blocking
            }
        }
        if (response) {
            await this.addResponse(response);
        }
        super.finish(error);
    }
}
