import { fetchMock } from 'cloudflare:test';

class FetchMock {
    constructor(currentMockAgent, additionalOpts) {
        this.mockAgent = currentMockAgent;
        this.additionalOpts = additionalOpts;
        this.proxy = new Proxy(this, {
            get(target, prop) {
                if (!target[prop]) {
                    return (path, body) =>
                        target.intercept({
                            method: prop.toUpperCase(),
                            path,
                            body,
                        });
                }

                return Reflect.get(target, prop);
            },
        });
    }

    intercept(options) {
        // TODO: Ensure empty body for GET and when explicit mocked.
        if (!options.body) {
            delete options.body;
        } else if (typeof options.body === 'object') {
            options.body = JSON.stringify(options.body);
        }

        const interceptedObject = {
            times(n) {
                interceptedObject.repeat = n;
                return interceptedObject;
            },
            twice() {
                return interceptedObject.times(2);
            },
            query: (query) => {
                options.path += `?${new URLSearchParams(query).toString()}`;
                return interceptedObject;
            },
            reply: (statusCode, body, headers) => {
                const bodyString = typeof body === 'object' ? JSON.stringify(body) : body;
                const intercepted = this.mockAgent.intercept({ ...options, headers: this.additionalOpts?.reqheaders }).reply(statusCode, body, {
                    headers: {
                        ...(typeof body === 'object' ? { 'content-type': 'application/json' } : {}),
                        ...(bodyString ? { 'content-length': bodyString.length.toString() } : {}),
                        ...headers,
                    },
                });

                if (this.repeat ?? interceptedObject.repeat) {
                    intercepted.times(this.repeat ?? interceptedObject.repeat);
                }

                return this.proxy;
            },
        };
        return interceptedObject;
    }
}

export function createFetchMock(url, additionalOpts) {
    return new FetchMock(fetchMock.get(url || 'https://awesome.site'), additionalOpts).proxy;
}
