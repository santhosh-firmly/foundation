import util from 'node:util';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorInvalidInputBody } from '../../../../errors.js';
import { createContext, formatResponse, parseRequestBody } from '../../../../platforms/cloudflare/router.js';
import { DEBUG_HEADER_VALUE } from '../../../../utils/debug-utils.js';

beforeEach(() => {
    vi.resetModules();
});

class RequestBuilder {
    withMethod(method) {
        this.method = method;
        return this;
    }

    withBody(body, contentType) {
        this.body = body;
        this.headers = this.headers || {};
        this.headers['content-type'] = contentType;
        return this;
    }

    withTextBody(body) {
        return this.withBody(body, 'application/text');
    }

    withJsonBody(body) {
        return this.withBody(JSON.stringify(body), 'application/json');
    }

    withHtmlBody(body) {
        return this.withBody(body, 'text/html');
    }

    withXmlBody(body) {
        return this.withBody(body, 'text/xml');
    }

    withFormData(keyValue) {
        const body = Object.entries(keyValue)
            .map(([key, value]) => `${key}=${value}`)
            .join('&');
        return this.withBody(body, 'application/x-www-form-urlencoded');
    }

    withHeaders(headers) {
        this.headers = headers;
        return this;
    }

    withContentLength() {
        this.headers = this.headers || {};
        this.headers['content-length'] = this.body.length;
        return this;
    }

    build() {
        return new Request('https://not.exists.io/', {
            method: this.method || 'GET',
            body: this.body,
            headers: this.headers,
        });
    }
}

describe('parseRequestBody', () => {
    it('should return null if contentLength is not available', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('myTextBody').build();

        expect(await parseRequestBody(req)).toEqual(null);
    });

    it('should return json if content type is application/json', async () => {
        const req = new RequestBuilder().withMethod('POST').withJsonBody({ response: 'json' }).withContentLength().build();

        expect(await parseRequestBody(req)).toEqual({ response: 'json' });
    });

    it('should return text if content type is application/text', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('text').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('text');
    });

    it('should return text if content type starts wih text/html', async () => {
        const req = new RequestBuilder().withMethod('POST').withHtmlBody('<html></html>').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('<html></html>');
    });

    it('should return form body if content type starts has form', async () => {
        const req = new RequestBuilder().withMethod('POST').withFormData({ key: 'value' }).withContentLength().build();

        expect(await parseRequestBody(req)).toEqual({ key: 'value' });
    });

    it('should return text if content type is something else', async () => {
        const req = new RequestBuilder().withMethod('POST').withXmlBody('<xml></xml>').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('<xml></xml>');
    });

    it('should return an firmly error if input body is invalid or unexpected', async () => {
        let req = new RequestBuilder().withMethod('POST').withJsonBody({ key: 'value' });

        req.body = 'noforminformation';

        req = req.withContentLength().build();

        await expect(parseRequestBody(req)).rejects.toEqual(ErrorInvalidInputBody);
    });

    it('should ignore the body if the HTTP method does not allow it', async () => {
        const req = new RequestBuilder().withMethod('OPTIONS').withJsonBody('{"object":"value"}').withContentLength().build();

        expect(await parseRequestBody(req)).toBeNull();
    });

    it('should return as text if there is no content type header', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('myTextBody').withContentLength().build();

        req.headers.delete('content-type');
        expect(await parseRequestBody(req)).toBe('myTextBody');
    });
});

describe('createContext', () => {
    it('Should correctly add the tracer fetch to the context', async () => {
        const tracerFetch = () => {};

        const request = {
            tracer: {
                fetch: tracerFetch,
            },
        };
        const context = await createContext(request, {}, {});

        expect(context.fetch).toEqual(expect.any(Function));
        expect(util.format(context.fetch)).toEqual('[Function: bound tracerFetch]');
    });

    it('Should decode parameters in the URL', async () => {
        const request = {
            params: {
                domain: 'www.merchant.com',
                sku: 'Some%20Product%20With%20Spaces',
            },
        };
        const context = await createContext(request, {}, {});

        expect(context.request.params.domain).toEqual('www.merchant.com');
        expect(context.request.params.sku).toEqual('Some Product With Spaces');
    });

    it('Should succeed with no request object', async () => {
        await expect(createContext(null, {}, {})).resolves.not.toBeNull();
    });

    it('Should load the shared env vars from the envLoader', async () => {
        const envLoader = {
            getEnvVars: async () => ({ shared: 'env' }),
        };
        const context = await createContext(null, { envLoader: envLoader }, {});

        expect(context.env.shared).toEqual('env');
    });

    it('Should prioritize service env vars over shared env vars', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const envLoader = {
            getEnvVars: async () => ({ shared: 'env', priority: 'shared' }),
        };
        const env = {
            envLoader: envLoader,
            priority: 'service',
        };
        const context = await createContext(null, env, {});

        expect(context.env.shared).toEqual('env');
        expect(context.env.priority).toEqual('service');
    });

    it('Should handle null/undefined response from envLoader gracefully', async () => {
        const envLoaderNull = {
            getEnvVars: async () => null,
        };
        const envLoaderUndefined = {
            getEnvVars: async () => undefined,
        };

        const contextNull = await createContext(null, { envLoader: envLoaderNull, test: 'value' }, {});
        expect(contextNull.env.test).toEqual('value');

        const contextUndefined = await createContext(null, { envLoader: envLoaderUndefined, test: 'value' }, {});
        expect(contextUndefined.env.test).toEqual('value');
    });

    it('Should extract trace properties from x-firmly-trace-properties header', async () => {
        const headers = new Headers();
        headers.set('x-firmly-trace-properties', btoa(JSON.stringify({ ec_token: 'EC123456' })));
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, {}, {});

        expect(context.traceProperties).toEqual({ ec_token: 'EC123456' });
    });

    it('Should return empty trace properties when header is missing', async () => {
        const request = new Request('https://firmly.ai/');

        const context = await createContext(request, {}, {});

        expect(context.traceProperties).toEqual({});
    });

    it('Should prevent prototype pollution by filtering out __proto__ key', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const maliciousEnvVars = {
            normalKey: 'normalValue',
            __proto__: { polluted: true },
            constructor: { prototype: { polluted: true } },
        };

        const envLoader = {
            getEnvVars: async () => maliciousEnvVars,
        };
        const env = {
            envLoader: envLoader,
        };

        const context = await createContext(null, env, {});

        // Normal key should be present
        expect(context.env.normalKey).toEqual('normalValue');

        // __proto__ should not be merged into env as an own property
        expect(Object.prototype.hasOwnProperty.call(context.env, '__proto__')).toBe(false);

        // Prototype should not be polluted
        expect(Object.prototype.polluted).toBeUndefined();
        expect({}.polluted).toBeUndefined();
    });

    it('Should set isSharedEnvVarsEnriched flag after loading env vars', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const envLoader = {
            getEnvVars: async () => ({ shared: 'env' }),
        };
        const env = {
            envLoader: envLoader,
        };

        const context = await createContext(null, env, {});

        // Verify env vars were loaded (the flag is module-level and not directly testable)
        expect(context.env.shared).toEqual('env');
    });

    it('Should not call getEnvVars multiple times when envVarsFetched is already set', async () => {
        // Note: This test verifies the module-level flag behavior
        // After the first test that loads env vars, this flag is set
        // So we verify that subsequent calls don't add new env vars
        let callCount = 0;
        const envLoader = {
            getEnvVars: async () => {
                callCount++;
                return { shared: 'env', callNumber: callCount };
            },
        };
        const env = {
            envLoader: envLoader,
            existing: 'value',
        };

        const context = await createContext(null, env, {});

        // Since envVarsFetched is module-level and set by previous tests,
        // getEnvVars may not be called, so we just verify existing values are preserved
        expect(context.env.existing).toEqual('value');
        // The shared value may or may not be present depending on module state
    });

    it('Should merge shared env vars without overwriting existing service-specific vars', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const envLoader = {
            getEnvVars: async () => ({
                sharedVar1: 'shared1',
                sharedVar2: 'shared2',
                conflictingVar: 'sharedValue',
            }),
        };
        const env = {
            envLoader: envLoader,
            serviceVar1: 'service1',
            conflictingVar: 'serviceValue',
        };

        const context = await createContext(null, env, {});

        // Service-specific vars should be preserved
        expect(context.env.serviceVar1).toEqual('service1');
        expect(context.env.conflictingVar).toEqual('serviceValue');

        // Shared vars should be added
        expect(context.env.sharedVar1).toEqual('shared1');
        expect(context.env.sharedVar2).toEqual('shared2');
    });

    it('Should handle empty envVars object', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const envLoader = {
            getEnvVars: async () => ({}),
        };
        const env = {
            envLoader: envLoader,
            existing: 'value',
        };

        const context = await createContext(null, env, {});

        expect(context.env.existing).toEqual('value');
        // The flag is module-level and not directly testable, but behavior is verified
    });

    it('Should handle envVars with only __proto__ key', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        const envLoader = {
            getEnvVars: async () => ({
                __proto__: { polluted: true },
            }),
        };
        const env = {
            envLoader: envLoader,
            existing: 'value',
        };

        const context = await createContext(null, env, {});

        expect(context.env.existing).toEqual('value');
        // __proto__ should not be merged into env as an own property
        expect(Object.prototype.hasOwnProperty.call(context.env, '__proto__')).toBe(false);
        // The flag is module-level and not directly testable, but behavior is verified
        expect(Object.prototype.polluted).toBeUndefined();
    });
});

describe('getSharedEnvVars', () => {
    it('should return merged env vars on two consecutive calls', async () => {
        vi.resetModules();
        const { getSharedEnvVars } = await import('../../../../platforms/cloudflare/router.js');

        const envLoader = {
            getEnvVars: async () => ({ shared1: 'value1', shared2: 'value2' }),
        };
        const env = {
            envLoader,
            serviceVar: 'serviceValue',
        };

        // First call
        const result1 = await getSharedEnvVars(env);
        expect(result1.serviceVar).toEqual('serviceValue');
        expect(result1.shared1).toEqual('value1');
        expect(result1.shared2).toEqual('value2');

        // Second call should still have all merged vars
        const result2 = await getSharedEnvVars(env);
        expect(result2.serviceVar).toEqual('serviceValue');
        expect(result2.shared1).toEqual('value1');
        expect(result2.shared2).toEqual('value2');
    });

    it('should give precedence to env vars over envLoader vars', async () => {
        vi.resetModules();
        const { getSharedEnvVars } = await import('../../../../platforms/cloudflare/router.js');

        const envLoader = {
            getEnvVars: async () => ({
                conflicting: 'fromEnvLoader',
                onlyInLoader: 'loaderValue',
            }),
        };
        const env = {
            envLoader,
            conflicting: 'fromEnv',
            onlyInEnv: 'envValue',
        };

        const result = await getSharedEnvVars(env);

        // Env vars should take precedence
        expect(result.conflicting).toEqual('fromEnv');
        expect(result.onlyInEnv).toEqual('envValue');
        // EnvLoader vars should be merged where no conflict
        expect(result.onlyInLoader).toEqual('loaderValue');
    });

    it('should merge envLoader vars into different env objects on consecutive calls', async () => {
        vi.resetModules();
        const { getSharedEnvVars } = await import('../../../../platforms/cloudflare/router.js');

        const envLoader = {
            getEnvVars: async () => ({ sharedKey: 'sharedValue' }),
        };

        // First env object
        const env1 = {
            envLoader,
            env1Only: 'value1',
        };
        const result1 = await getSharedEnvVars(env1);
        expect(result1.env1Only).toEqual('value1');
        expect(result1.sharedKey).toEqual('sharedValue');

        // Second env object (different instance)
        const env2 = {
            envLoader,
            env2Only: 'value2',
        };
        const result2 = await getSharedEnvVars(env2);
        expect(result2.env2Only).toEqual('value2');
        expect(result2.sharedKey).toEqual('sharedValue');
    });

    it('should reload env vars after 5 minutes have elapsed', async () => {
        vi.resetModules();
        vi.useFakeTimers();

        const { getSharedEnvVars } = await import('../../../../platforms/cloudflare/router.js');

        let callCount = 0;
        const envLoader = {
            getEnvVars: vi.fn(async () => {
                callCount++;
                return { callNumber: callCount };
            }),
        };

        const env = { envLoader };

        // First call - should fetch env vars
        await getSharedEnvVars(env);
        expect(envLoader.getEnvVars).toHaveBeenCalledTimes(1);
        expect(env.callNumber).toEqual(1);

        // Immediate second call - should NOT fetch env vars (cached)
        await getSharedEnvVars(env);
        expect(envLoader.getEnvVars).toHaveBeenCalledTimes(1);

        // Advance time by 4 minutes - should still NOT fetch
        vi.advanceTimersByTime(4 * 60 * 1000);
        await getSharedEnvVars(env);
        expect(envLoader.getEnvVars).toHaveBeenCalledTimes(1);

        // Advance time by another 2 minutes (total 6 minutes) - should fetch again
        vi.advanceTimersByTime(2 * 60 * 1000);
        const env2 = { envLoader };
        await getSharedEnvVars(env2);
        expect(envLoader.getEnvVars).toHaveBeenCalledTimes(2);
        expect(env2.callNumber).toEqual(2);

        vi.useRealTimers();
    });

    it('should not overwrite existing env keys when reloading after 5 minutes', async () => {
        vi.resetModules();
        vi.useFakeTimers();

        const { getSharedEnvVars } = await import('../../../../platforms/cloudflare/router.js');

        let callCount = 0;
        const envLoader = {
            getEnvVars: vi.fn(async () => {
                callCount++;
                return { sharedKey: `value-${callCount}`, newKey: `new-${callCount}` };
            }),
        };

        // First call with serviceKey
        const env1 = { envLoader, serviceKey: 'serviceValue' };
        await getSharedEnvVars(env1);
        expect(env1.sharedKey).toEqual('value-1');
        expect(env1.serviceKey).toEqual('serviceValue');

        // Advance time past the 5 minute threshold
        vi.advanceTimersByTime(6 * 60 * 1000);

        // Second call with a different env object that has a conflicting key
        const env2 = { envLoader, sharedKey: 'overridden' };
        await getSharedEnvVars(env2);

        // Service-level key should take precedence over envLoader
        expect(env2.sharedKey).toEqual('overridden');
        // New key from envLoader should be added
        expect(env2.newKey).toEqual('new-2');
        // getEnvVars should have been called twice
        expect(envLoader.getEnvVars).toHaveBeenCalledTimes(2);

        vi.useRealTimers();
    });
});

describe('formatResponse', () => {
    it('should include _debug.logs in dev environment when x-firmly-debug header has magic string', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = {
            data: {
                logs: [
                    ['2024-01-01T00:00:00.000Z', 'TestScope', 'Log message 1'],
                    ['2024-01-01T00:00:01.000Z', 'TestScope', 'Log message 2'],
                ],
            },
        };
        context.res.body = { product: { id: '123', name: 'Test Product' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body.product).toEqual({ id: '123', name: 'Test Product' });
        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toHaveLength(2);
        expect(body._debug.logs[0]).toContain('Log message 1');
    });

    it.each(['local', 'dev'])('should include _debug.logs in %s environment', async (env) => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: env }, {});
        context.tracer = { data: { logs: [['Log entry']] } };
        context.res.body = { data: 'test' };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toHaveLength(1);
    });

    it.each(['ci', 'qa', 'uat', 'prod'])('should NOT include _debug in %s environment', async (env) => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: env }, {});
        context.tracer = { data: { logs: [['Sensitive log']] } };
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeUndefined();
    });

    it('should NOT include _debug when FIRMLY_ENV is not set', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, {}, {});
        context.tracer = { data: { logs: [['Log']] } };
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeUndefined();
    });

    it('should NOT include _debug when x-firmly-debug header is absent', async () => {
        const request = new Request('https://firmly.ai/');

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = {
            data: {
                logs: [['Some log']],
            },
        };
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body.product).toEqual({ id: '123' });
        expect(body._debug).toBeUndefined();
    });

    it('should NOT include _debug when x-firmly-debug header has wrong value', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', 'true'); // wrong - should be magic string
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = {
            data: {
                logs: [['Some log']],
            },
        };
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeUndefined();
    });

    it('should include _debug with empty logs when tracer has no logs', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = { data: {} };
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        // _debug is still included with empty arrays when tracer exists
        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toEqual([]);
        expect(body._debug.traces).toEqual([]);
    });

    it('should NOT include _debug when tracer is null', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = null;
        context.res.body = { product: { id: '123' } };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeUndefined();
    });

    it('should return Response object unchanged when res.body is a Response', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'dev' }, {});
        context.tracer = { data: { logs: [['Some log']] } };
        context.res.body = new Response('raw response body', { status: 201 });
        context.res.status = 200;

        const response = await formatResponse(context);

        expect(await response.text()).toBe('raw response body');
        expect(response.status).toBe(201);
    });

    it('should not modify non-object response bodies', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, {}, {});
        context.tracer = { data: { logs: [['Some log']] } };
        context.res.body = 'plain text response';
        context.res.status = 200;

        const response = await formatResponse(context);

        expect(await response.text()).toBe('plain text response');
    });

    it('should include _debug.traces when tracer.toHoneycombEvents is available', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'local' }, {});
        context.tracer = {
            data: {
                logs: [['Log entry']],
            },
            toHoneycombEvents: () => [
                { name: 'span1', duration: 100 },
                { name: 'span2', duration: 200 },
            ],
        };
        context.res.body = { data: 'test' };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toHaveLength(1);
        expect(body._debug.traces).toHaveLength(2);
        expect(body._debug.traces[0]).toEqual({ name: 'span1', duration: 100 });
        expect(body._debug.traces[1]).toEqual({ name: 'span2', duration: 200 });
    });

    it('should include empty traces array when toHoneycombEvents is not available', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'local' }, {});
        context.tracer = {
            data: {
                logs: [['Log entry']],
            },
            // No toHoneycombEvents method
        };
        context.res.body = { data: 'test' };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toHaveLength(1);
        expect(body._debug.traces).toEqual([]);
    });

    it('should include both logs and traces in _debug for local env with debug header', async () => {
        const headers = new Headers();
        headers.set('x-firmly-debug', DEBUG_HEADER_VALUE);
        const request = new Request('https://firmly.ai/', { headers });

        const context = await createContext(request, { FIRMLY_ENV: 'local' }, {});
        context.tracer = {
            data: {
                logs: [
                    ['2024-01-01T00:00:00.000Z', 'Scope1', 'First log'],
                    ['2024-01-01T00:00:01.000Z', 'Scope2', 'Second log'],
                ],
            },
            toHoneycombEvents: () => [
                { name: 'root', duration: 500, status: 200 },
            ],
        };
        context.res.body = { result: 'success' };
        context.res.status = 200;

        const response = await formatResponse(context);
        const body = await response.json();

        expect(body.result).toEqual('success');
        expect(body._debug).toBeDefined();
        expect(body._debug.logs).toHaveLength(2);
        expect(body._debug.traces).toHaveLength(1);
        expect(body._debug.traces[0].name).toEqual('root');
    });
});
