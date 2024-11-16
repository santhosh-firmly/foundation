import { trace, SpanStatusCode } from '@firmly/otel-cf-workers';

const config = {
    redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key', 'x-firmly-auth'],
    redactResponseHeaders: ['set-cookie'],
};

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

function constructRequestAttributes(request) {
    return {
        'request.headers': request.headers ? redactHeaders(request.headers, config.redactRequestHeaders) : undefined,
        'request.method': request.method,
        'request.redirect': request.redirect,
        'request.referer': request.headers.get('referer'),
        'request.origin': request.headers.get('origin'),
        'request.url': request.url,
        'request.user_agent': request.headers.get('user-agent'),
        'request.proto': request.headers.get('proto'),
        'request.tls_version': request.cf?.tlsVersion,
        'request.edge_request_keep_alive_status': request.cf?.edgeRequestKeepAliveStatus,
        'request.http_protocol': request.cf?.httpProtocol,
        ray: request.headers.get('cf-ray'),
        'client.ip': request.headers.get('cf-connecting-ip'),
        'client.continent': request.cf?.continent,
        'client.longitude': request.cf?.longitude,
        'client.latitude': request.cf?.latitude,
        'client.asn': request.cf?.asn,
        'client.country': request.cf?.country,
        'client.city': request.cf?.city,
        'client.region': request.cf?.region,
        'client.region_code': request.cf?.regionCode,
        'client.as_organization': request.cf?.asOrganization,
        'client.metro_code': request.cf?.metroCode,
        'client.postal_code': request.cf?.postalCode,
        'server.colo': request.cf?.colo,
    };
}
function constructResponseAttributes(response) {
    return {
        'response.headers': response.headers ? redactHeaders(response.headers, config.redactResponseHeaders) : undefined,
        'response.ok': response.ok,
        'response.redirected': response.redirected,
        'response.status': response.status,
        'response.statusText': response.statusText,
        'response.url': response.url,
    };
}

/**
 * Wrapping in order to add additional attributes to the span.
 * @param {*} binding
 * @param {*} bindingName
 * @param {*} bindingType
 * @returns
 */
function wrapFetcher(binding, bindingName, bindingType) {
    return {
        fetch: new Proxy(binding.fetch, {
            apply: async (target, thisArg, argArray) => {
                const [input, init] = argArray;
                const request = new Request(input, init);
                let name = `${bindingType}_${bindingName}`;
                if (init?.name) {
                    name += `_${init.name}`;
                } else if (input?.name) {
                    name += `_${input.name}`;
                }
                const tracer = trace.getTracer(bindingType);
                // eslint-disable-next-line prefer-const
                let { result, error } = await tracer.startActiveSpan(name, async (span) => {
                    span.setAttributes(constructRequestAttributes(request));
                    try {
                        result = await Reflect.apply(target, binding, [request]);
                        span.setAttributes(constructResponseAttributes(result));
                        return { span, result, error: null };
                    } catch (reason) {
                        span.setStatus({ code: SpanStatusCode.ERROR });
                        return { span, result: null, error: reason };
                    } finally {
                        span?.end();
                    }
                });
                if (error) {
                    throw error;
                }
                return result;
            },
        }),
    };
}

/**
 * We are wrapping the bindings of the service, so that we can add tracing to all the fetch calls made by the binding.
 * @param {*} env
 * @returns
 */
export function wrapServiceBindings(env) {
    const wrappedEnv = {};
    for (const key of Object.keys(env)) {
        if (env[key]?.constructor?.name?.toLowerCase() === 'bound fetcher') {
            wrappedEnv[key] = wrapFetcher(env[key], key, 'ServiceBinding');
        } else {
            wrappedEnv[key] = env[key];
        }
    }
    return wrappedEnv;
}

export async function wrappedClientFetch(input, init) {
    const request = new Request(input, init);
    const tracer = trace.getTracer('fetch');
    return tracer.startActiveSpan(init?.name || request.url, async (span) => {
        if (init?.proxyThrough) {
            span.setAttribute('proxy', init.proxyThrough);
        }
        span.setAttribute('retryCount', init?.retryCount);
        span.setAttributes(constructRequestAttributes(request));
        try {
            const result = await fetch(request);
            span.setAttributes(constructResponseAttributes(result));
            return result;
        } catch (reason) {
            span.setStatus({ code: SpanStatusCode.ERROR, message: reason.message });
            throw reason;
        } finally {
            span.end();
        }
    });
}

export function getTracer(request) {
    if (request?.tracer) {
        return request.tracer;
    }
    return {
        addData: (data) => {
            const flattenObject = function flattten(obj) {
                return Object.entries(obj).reduce((acc, [key, value]) => {
                    if (typeof value === 'object' && value !== null) {
                        Object.entries(flattenObject(value)).forEach(([subKey, subValue]) => {
                            acc[`${key}.${subKey}`] = subValue;
                        });
                    } else {
                        acc[key] = value;
                    }
                    return acc;
                }, {});
            };
            const flattened = flattenObject(data);
            trace?.getActiveSpan()?.setAttributes(flattened);
        },
        setName: (name) => trace?.getActiveSpan()?.updateName(name),
        updateName: (name) => trace?.getActiveSpan()?.updateName(name),
        setStatus: (status) => trace?.getActiveSpan()?.setStatus(status),
        startActiveSpan: (...args) => {
            const tracer = trace.getTracer(args[0]);
            return tracer.startActiveSpan(...args);
        },
        recordException: (exception) => trace?.getActiveSpan()?.recordException(exception),
    };
}
