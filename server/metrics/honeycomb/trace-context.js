const byteToHex = [];
const TRACE_PARENT_REGEX = /^[\dabcdef]{2}-([\dabcdef]{32})-([\dabcdef]{16})-(([\dabcdef]{2}))/;

for (let n = 0; n <= 0xff; ++n) {
    const hexOctet = n.toString(16).padStart(2, '0');
    byteToHex.push(hexOctet);
}

function generateId(length) {
    const buffer = new Uint8Array(length / 2);
    crypto.getRandomValues(buffer);
    const hex = new Array(buffer.length);
    for (let i = 0; i < buffer.length; ++i) hex[i] = byteToHex[buffer[i]];

    return hex.join('').toLowerCase();
}

function parseTraceParentHeader(header) {
    const match = TRACE_PARENT_REGEX.exec(header.trim());
    if (match) {
        return {
            trace_id: match[1],
            parent_id: match[2],
            sampled: match[3] === '01',
        };
    }

    return null;
}

export class TraceContext {
    version = 0;

    trace_id;

    parent_id;

    span_id;

    sampled = true;

    constructor(parent) {
        this.span_id = generateId(16);
        if (parent) {
            this.trace_id = parent.trace_id;
            this.parent_id = parent.parent_id;
            if (parent.sampled !== undefined) {
                this.sampled = parent.sampled;
            }
        } else {
            this.trace_id = generateId(32);
        }
    }

    static newTraceContextFromParentHeader(traceParent) {
        let parentInfo;

        if (traceParent) {
            parentInfo = parseTraceParentHeader(traceParent);
        }

        return new TraceContext(parentInfo);
    }

    static newTraceContext(request) {
        const traceParent = request?.headers?.get?.('traceparent');
        let parentInfo;

        if (traceParent) {
            parentInfo = parseTraceParentHeader(traceParent);
        }

        return new TraceContext(parentInfo);
    }

    getChildContext() {
        return new TraceContext({
            trace_id: this.trace_id,
            parent_id: this.span_id,
            sampled: this.sampled,
        });
    }

    getHeaders() {
        return {
            traceparent: `00-${this.trace_id}-${this.span_id}-${this.sampled ? '01' : '00'}`,
        };
    }
}
