/* eslint-disable no-param-reassign */
const mockAgent = globalThis.getMiniflareFetchMock();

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
            query: (query) => {
                options.path += `?${new URLSearchParams(query).toString()}`;
                return interceptedObject;
            },
            reply: (statusCode, body, headers) => {
                this.mockAgent.intercept({ ...options, headers: this.additionalOpts?.reqheaders }).reply(statusCode, body, {
                    headers: {
                        ...(typeof body === 'object' ? { 'content-type': 'application/json' } : {}),
                        ...headers,
                    },
                });

                return this.proxy;
            },
        };
        return interceptedObject;
    }
}

export function createFetchMock(url, additionalOpts) {
    return new FetchMock(mockAgent.get(url || 'https://awesome.site'), additionalOpts).proxy;
}
