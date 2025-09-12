import { parentSpanStore } from '../../stores.js';
import { postAnalyticsEvent } from '../analytics.js';

const redactHeaders = (from, toRedact = []) => {
    const to = {};
    for (const [key, value] of from.entries()) {
        const lowerKey = key.toLowerCase();
        to[lowerKey] = toRedact.includes(lowerKey) ? 'REDACTED' : value;

        if (lowerKey === 'user-agent' && value.startsWith('firmly.ai')) {
            // Secret UA detected. It must be redacted from the traces.
            to[lowerKey] = 'REDACTED';
        }
    }

    return to;
};

export class Span {
    eventMeta;

    data = {};

    childSpans = [];

    request;

    response;

    constructor(init, config) {
        this.config = config;
        this.eventMeta = {
            timestamp: Date.now(),
            name: init.name,
            trace: init.trace_context,
            service: init.service,
        };
    }

    toHoneycombEvents() {
        const event = { ...this.data, ...this.eventMeta };
        const childEvents = this.childSpans.map((span) => span.toHoneycombEvents()).flat(1);
        return [event, ...childEvents];
    }

    setName(name) {
        if (name) {
            this.eventMeta.name = name;
        }
    }

    addData(data) {
        Object.assign(this.data, data);
    }

    async addRequest(request) {
        if (!request) return;

        this.request = request;
        const { cf } = request;

        let requestBody = null;
        let requestBodySize = 0;

        const isLowerEnv = this.config.environment === 'dev' || this.config.environment === 'qa';

        if (request.body && isLowerEnv) {
            try {
                const requestClone = request.clone();
                const bodyText = await requestClone.text();
                requestBodySize = bodyText.length;

                const maxBodySize = this.config.maxRequestBodySize || 30000; // 30KB default
                if (bodyText.length <= maxBodySize) {
                    requestBody = bodyText;
                } else {
                    requestBody = bodyText.substring(0, maxBodySize) + `...[truncated, original size: ${bodyText.length} bytes]`;
                }
            } catch (error) {
                requestBody = `[Error reading request body: ${error.message}]`;
            }
        }

        const json = {
            headers: request.headers ? redactHeaders(request.headers, this.config.redactRequestHeaders) : undefined,
            method: request.method,
            redirect: request.redirect,
            referer: request.headers.get('referer'),
            origin: request.headers.get('origin'),
            url: request.url,
            user_agent: request.headers.get('user-agent'),
            proto: request.headers.get('proto'),
            // tls_cipher: cf?.tlsCipher,
            tls_version: cf?.tlsVersion,
            edge_request_keep_alive_status: cf?.edgeRequestKeepAliveStatus,
            http_protocol: cf?.httpProtocol,
            ...(isLowerEnv && {
                body: requestBody,
                body_size: requestBodySize,
            }),
        };

        this.addData({
            request: json,
            ray: request.headers.get('cf-ray'),
            client: {
                ip: request.headers.get('cf-connecting-ip'),
                continent: cf?.continent,
                longitude: cf?.longitude,
                latitude: cf?.latitude,
                asn: cf?.asn,
                country: cf?.country,
                city: cf?.city,
                region: cf?.region,
                region_code: cf?.regionCode,
                as_organization: cf?.asOrganization,
                metro_code: cf?.metroCode,
                postal_code: cf?.postalCode,
            },
            server: {
                colo: cf?.colo,
            },
        });
    }

    async addResponse(response) {
        if (!response) return;
        this.response = response;

        let responseBody = null;
        let responseBodySize = 0;

        const isLowerEnv = this.config.environment === 'dev' || this.config.environment === 'qa';

        if (response.body && isLowerEnv) {
            try {
                const responseClone = response.clone();
                const bodyText = await responseClone.text();
                responseBodySize = bodyText.length;

                const maxBodySize = this.config.maxResponseBodySize || 50000; // 50KB default
                if (bodyText.length <= maxBodySize) {
                    responseBody = bodyText;
                } else {
                    responseBody = bodyText.substring(0, maxBodySize) + `...[truncated, original size: ${responseBodySize} bytes]`;
                }
            } catch (error) {
                responseBody = `[Error reading response body: ${error.message}]`;
            }
        }

        const json = {
            headers: response.headers ? redactHeaders(response.headers, this.config.redactResponseHeaders) : undefined,
            ok: response.ok,
            redirected: response.redirected,
            status: response.status,
            statusText: response.statusText,
            url: response.url,
            ...(isLowerEnv && {
                body: responseBody,
                body_size: responseBodySize,
            }),
        };
        this.addData({ response: json });
    }

    log(...message) {
        this.data.logs = this.data.logs || [];
        this.data.logs.push(message);
    }

    start() {
        this.eventMeta.timestamp = Date.now();
    }

    finish() {
        this.eventMeta.duration_ms = Date.now() - this.eventMeta.timestamp;
        const event = { ...this.data, ...this.eventMeta };
        postAnalyticsEvent('trace-span', event);
    }

    setError(error) {
        this.error = error;
    }

    async fetch(input, init) {
        const request = new Request(input, init);
        const childSpan = this.startChildSpan(init?.name || request.url, 'fetch');
        childSpan.addData({ proxy: init.proxyThrough, retryCount: init?.retryCount });
        const traceHeaders = childSpan.eventMeta.trace.getHeaders();
        request.headers.set('traceparent', traceHeaders.traceparent);
        if (traceHeaders.tracestate) {
            request.headers.set('tracestate', traceHeaders.tracestate);
        }

        await childSpan.addRequest(request, init?.firmlyDebug);
        try {
            const result = await fetch(request);
            await childSpan.addResponse(result);
            return result;
        } catch (reason) {
            childSpan.addData({ exception: reason });
            throw reason;
        } finally {
            childSpan.finish();
        }
    }

    startChildSpan(name, serviceName) {
        const parentSpan = parentSpanStore.getStore();
        // if there is a deesignated parent span then use it (currently used for waitUntil)
        if (parentSpan && parentSpan !== this) {
            return parentSpan.startChildSpan(name, serviceName);
        }
        const { trace } = this.eventMeta;
        const service = serviceName ? { name: serviceName } : this.eventMeta.service;
        const span = new Span({ name, trace_context: trace.getChildContext(), service }, this.config);
        this.childSpans.push(span);
        return span;
    }
}
