// Empirically tested with Cloudflare
const LIMIT_CHARS_LOG_LINE = 2056;

function chunkSubstr(str, size) {
    const numChunks = Math.ceil(str.length / size);
    const chunks = new Array(numChunks);

    for (let i = 0, s = 0, e = size; i < numChunks; ++i, s += size, e += size) {
        chunks[i] = str.slice(s, e);
    }

    return chunks;
}

export function postAnalyticsEvent(eventType, details) {
    // Console is used here to leverage logpush from Cloudflare to be the medium of event posting
    (globalThis.originalConsole || console).info(...chunkSubstr(JSON.stringify(details), LIMIT_CHARS_LOG_LINE), eventType, 'event');
}
