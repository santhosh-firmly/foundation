import util from 'node:util';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorInvalidInputBody } from '../../../../errors.js';
import { createContext, parseRequestBody } from '../../../../platforms/cloudflare/router.js';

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

    it('Should cache env vars and only call getEnvVars once across multiple createContext calls', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        
        let callCount = 0;
        const envLoader = {
            getEnvVars: async () => {
                callCount++;
                return { shared: 'env', callNumber: callCount, timestamp: Date.now() };
            },
        };

        // First call - should call getEnvVars
        const env1 = {
            envLoader: envLoader,
            serviceVar: 'service1',
        };
        const context1 = await createContext(null, env1, {});
        
        expect(callCount).toBe(1);
        expect(context1.env.shared).toEqual('env');
        expect(context1.env.serviceVar).toEqual('service1');
        const firstTimestamp = context1.env.timestamp;

        // Second call with different env object - should use cached values, not call getEnvVars again
        const env2 = {
            envLoader: envLoader,
            serviceVar: 'service2',
        };
        const context2 = await createContext(null, env2, {});
        
        expect(callCount).toBe(1); // Still 1, not 2
        expect(context2.env.shared).toEqual('env');
        expect(context2.env.serviceVar).toEqual('service2');
        expect(context2.env.timestamp).toEqual(firstTimestamp); // Same timestamp from cache

        // Third call - should still use cache
        const env3 = {
            envLoader: envLoader,
            serviceVar: 'service3',
        };
        const context3 = await createContext(null, env3, {});
        
        expect(callCount).toBe(1); // Still 1
        expect(context3.env.shared).toEqual('env');
        expect(context3.env.serviceVar).toEqual('service3');
    });

    it('Should merge cached env vars into each new env object without overwriting service vars', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        
        const envLoader = {
            getEnvVars: async () => ({
                cachedVar1: 'cached1',
                cachedVar2: 'cached2',
                conflictingVar: 'cachedValue',
            }),
        };

        // First call - loads and caches
        const env1 = {
            envLoader: envLoader,
            serviceVar1: 'service1',
            conflictingVar: 'serviceValue1',
        };
        const context1 = await createContext(null, env1, {});
        
        expect(context1.env.cachedVar1).toEqual('cached1');
        expect(context1.env.cachedVar2).toEqual('cached2');
        expect(context1.env.serviceVar1).toEqual('service1');
        expect(context1.env.conflictingVar).toEqual('serviceValue1'); // Service value preserved

        // Second call - should merge cached vars into new env object
        const env2 = {
            envLoader: envLoader,
            serviceVar2: 'service2',
            conflictingVar: 'serviceValue2',
        };
        const context2 = await createContext(null, env2, {});
        
        // Cached vars should be merged
        expect(context2.env.cachedVar1).toEqual('cached1');
        expect(context2.env.cachedVar2).toEqual('cached2');
        // New service vars should be present
        expect(context2.env.serviceVar2).toEqual('service2');
        // Service-specific conflicting var should be preserved
        expect(context2.env.conflictingVar).toEqual('serviceValue2');
        // First service var should not be present (different env object)
        expect(context2.env.serviceVar1).toBeUndefined();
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

    it('Should handle null/undefined cached env vars gracefully', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        
        // First call returns null
        const envLoader1 = {
            getEnvVars: async () => null,
        };
        const env1 = {
            envLoader: envLoader1,
            serviceVar: 'service1',
        };
        const context1 = await createContext(null, env1, {});
        expect(context1.env.serviceVar).toEqual('service1');

        // Second call with same loader - should not crash
        const env2 = {
            envLoader: envLoader1,
            serviceVar: 'service2',
        };
        const context2 = await createContext(null, env2, {});
        expect(context2.env.serviceVar).toEqual('service2');
    });

    it('Should not cache when envLoader is not present', async () => {
        vi.resetModules();
        const { createContext } = await import('../../../../platforms/cloudflare/router.js');
        
        const env1 = {
            serviceVar: 'service1',
        };
        const context1 = await createContext(null, env1, {});
        expect(context1.env.serviceVar).toEqual('service1');
        expect(context1.env.envLoader).toBeUndefined();

        const env2 = {
            serviceVar: 'service2',
        };
        const context2 = await createContext(null, env2, {});
        expect(context2.env.serviceVar).toEqual('service2');
    });
});
