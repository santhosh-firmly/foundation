import { sleep } from '../../../utils/sleep.js';
import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { integer, string, object, min, max, trimmed, coerce, optional, record } from '../../../schema/definitions.js';
import { FirmlyAlertableError, ErrorUnauthorized, FirmlyError } from '../../../errors.js';

beforeEach(() => {
    vi.resetModules();
});

/**
 * Compare two objects while ignoring specified nested keys
 * @param {Object} obj1 - First object to compare
 * @param {Object} obj2 - Second object to compare
 * @param {string[]} omitKeys - Array of dot-notation paths to ignore (e.g., ['res.headers.date', 'id'])
 */
function compareObjectsOmitKeys(obj1, obj2, omitKeys = []) {
    function getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }

    function shouldSkipPath(path) {
        return omitKeys.some((omitPath) => {
            // Handle exact matches
            if (omitPath === path) return true;
            // Handle wildcard matches (e.g., 'headers.*')
            if (omitPath.endsWith('.*') && path.startsWith(omitPath.slice(0, -2))) return true;
            return false;
        });
    }

    function compareRecursively(value1, value2, currentPath = '') {
        // Skip comparison for omitted paths
        if (shouldSkipPath(currentPath)) return;

        // Handle null/undefined
        if (value1 === value2) return;
        if (value1 == null || value2 == null) {
            expect(value1).toEqual(value2);
            return;
        }

        // Handle different types
        if (typeof value1 !== typeof value2) {
            expect(value1).toEqual(value2);
            return;
        }

        // Handle arrays
        if (Array.isArray(value1)) {
            expect(Array.isArray(value2)).toBe(true);
            expect(value1.length).toEqual(value2.length);
            value1.forEach((item, index) => {
                compareRecursively(item, value2[index], `${currentPath}[${index}]`);
            });
            return;
        }

        // Handle objects (but not Date, RegExp, etc)
        if (typeof value1 === 'object' && value1.constructor === Object) {
            const keys1 = Object.keys(value1);
            const keys2 = Object.keys(value2);

            // Filter out omitted keys before comparing
            const relevantKeys1 = keys1.filter((k) => !shouldSkipPath(currentPath ? `${currentPath}.${k}` : k));
            const relevantKeys2 = keys2.filter((k) => !shouldSkipPath(currentPath ? `${currentPath}.${k}` : k));

            // Check for extra/missing keys (excluding omitted ones)
            const extraKeys = relevantKeys1.filter((k) => !relevantKeys2.includes(k));
            const missingKeys = relevantKeys2.filter((k) => !relevantKeys1.includes(k));

            if (extraKeys.length || missingKeys.length) {
                expect({ extraKeys, missingKeys }).toEqual({ extraKeys: [], missingKeys: [] });
            }

            // Compare each property recursively
            relevantKeys1.forEach((key) => {
                const newPath = currentPath ? `${currentPath}.${key}` : key;
                compareRecursively(value1[key], value2[key], newPath);
            });
            return;
        }

        // Handle primitive values
        expect(value1).toEqual(value2);
    }

    compareRecursively(obj1, obj2);
}

describe('Router', () => {
    let Router;
    let cloudflareRouterMock;

    beforeEach(async () => {
        vi.clearAllMocks();
        Router = (await import('../../../server/router.js')).default;
        cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
    });

    it('Should successfuly register routes and return 204 if there is no body', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue();
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response).toBeInstanceOf(Response);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].request).toEqual(request);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].route).toEqual({
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        });
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res).toEqual({
            rawHeaders: {},
            headers: {},
            status: 204,
        });
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].appName).toEqual('name');
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].appVersion).toEqual('version');
        console.log('Test completed');
    });

    it('Should return 200 when there is a body', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);
        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response).toBeInstanceOf(Response);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        console.log(JSON.stringify(cloudflareRouterMock.formatResponse.mock.calls[0][0].request, null, 2));
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].request).toEqual(request);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].route).toEqual({
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        });
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res).toEqual({
            rawHeaders: {},
            headers: {},
            body: {
                someResponseObject: {
                    first: 1,
                    second: 2,
                },
            },
            status: 200,
        });
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].appName).toEqual('name');
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].appVersion).toEqual('version');
    });

    it('Should return 404 for unknown routes', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue();
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/unknown/route');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response.status).toBe(404);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        compareObjectsOmitKeys(
            cloudflareRouterMock.formatResponse.mock.calls[0][0].res,
            {
                body: new FirmlyError({
                    code: 404,
                    description: 'This route was not found in this server.',
                    error: 'RouteNotFound',
                }),
                status: 404,
                headers: {
                    'Access-Control-Allow-Headers': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
                    'Access-Control-Allow-Origin': '*',
                },
            },
            [
                'headers.x-firmly-instance',
                'headers.x-firmly-count',
                'headers.x-firmly-version',
                'headers.x-firmly-cache',
                'headers.Vary',
                'headers.content-type',
            ],
        );
    });

    it('Should return 404 for unknown methods', async () => {
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
            method: 'POST',
        });
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response.status).toBe(404);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        compareObjectsOmitKeys(
            cloudflareRouterMock.formatResponse.mock.calls[0][0].res,
            {
                body: new FirmlyError({
                    code: 404,
                    description: 'This route was not found in this server.',
                    error: 'RouteNotFound',
                }),
                status: 404,
                headers: {
                    'Access-Control-Allow-Headers': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
                    'Access-Control-Allow-Origin': '*',
                },
            },
            [
                'headers.x-firmly-instance',
                'headers.x-firmly-count',
                'headers.x-firmly-version',
                'headers.x-firmly-cache',
                'headers.Vary',
                'headers.content-type',
            ],
        );
    });

    it('Should validate input schema (URL)', async () => {
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                input: {
                    params: object({
                        type: integer(),
                    }),
                    query: object({
                        page: max(min(integer(), 0), 10),
                    }),
                    body: object({
                        bodyParam: trimmed(string()),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(400);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(400);
        // compareObjectsOmitKeys(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.headers, {
        //     'Access-Control-Allow-Headers': '*',
        //     'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
        //     'Access-Control-Allow-Origin': '*',
        // }, ['x-firmly-instance', 'x-firmly-count', 'x-firmly-version', 'x-firmly-cache', 'Vary', 'content-type']);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyError({
                code: 400,
                description: 'At path: type -- Expected an integer, but received: "keys"',
                error: 'InvalidInputParams',
            }),
        );
        // expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
        //     ...rawContext,
        //     route: routeDefinition,
        //     res: {
        //         body: {
        //             code: 400,
        //             description: 'At path: type -- Expected an integer, but received: "keys"',
        //             error: 'InvalidInputParams',
        //         },
        //         status: 400,
        //         headers: {},
        //     },
        // });
    });

    it('Should validate input schema (Query)', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                input: {
                    params: object({
                        type: string(),
                    }),
                    query: object({
                        page: max(min(integer(), 0), 10),
                    }),
                    body: object({
                        bodyParam: trimmed(string()),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys?page=-1');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);
        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(400);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(400);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyError({
                code: 400,
                description: 'At path: page -- Expected an integer, but received: "-1"',
                error: 'InvalidInputQuery',
            }),
        );
    });

    it('Should validate input schema (Body)', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                input: {
                    params: object({
                        type: string(),
                    }),
                    query: object({
                        page: max(
                            min(
                                coerce(integer(), string(), (value) => parseInt(value)),
                                0,
                            ),
                            10,
                        ),
                    }),
                    body: object({
                        bodyParam: trimmed(string()),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys?page=1');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(400);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyError({
                code: 400,
                description: 'At path: bodyParam -- Expected a string, but received: undefined',
                error: 'InvalidInputBody',
            }),
        );
    });

    it('Should validate output schema', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                third: ' not a trimmed string ',
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                output: {
                    body: object({
                        someResponseObject: object({
                            first: integer(),
                            second: integer(),
                            third: trimmed(string()),
                        }),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(
            request,
            {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
            ctx,
        );
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(400);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(400);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyError({
                code: 400,
                description: 'At path: someResponseObject.second -- Expected an integer, but received: undefined',
                error: 'InvalidReturnValue',
            }),
        );
    });

    it('Should validate output schema (log Only)', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                third: ' not a trimmed string ',
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                output: {
                    body: object({
                        someResponseObject: object({
                            first: integer(),
                            second: integer(),
                            third: trimmed(string()),
                        }),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(200);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(200);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual({
            someResponseObject: {
                first: 1,
                third: ' not a trimmed string ',
            },
        });
    });

    it('Should force formats in output schema', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue({
            someResponseObject: {
                first: '1',
                second: '2',
                third: ' not a trimmed string ',
            },
        });
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/:type',
            schema: {
                output: {
                    body: object({
                        someResponseObject: object({
                            first: coerce(integer(), string(), parseInt),
                            second: coerce(integer(), string(), parseInt),
                            third: trimmed(string()),
                        }),
                    }),
                },
            },
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(
            request,
            {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
            ctx,
        );
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(200);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(200);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual({
            someResponseObject: {
                first: 1,
                second: 2,
                third: 'not a trimmed string',
            },
        });
    });

    it('Should execute auth strategy', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn();
        const mockAuthStrategy = vi.fn();
        const routeDefinition = {
            name: 'getKeys',
            auth: mockAuthStrategy,
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(204);
        expect(mockAuthStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(204);
    });

    it('Should stop the flow if the auth strategy fails', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        const mockAuthStrategy = vi.fn().mockRejectedValue(
            new FirmlyAlertableError({
                code: 401,
                description: 'Not authorized',
                error: 'Unauthorized',
            }),
        );
        const routeDefinition = {
            name: 'getKeys',
            auth: mockAuthStrategy,
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(401);
        expect(mockAuthStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(401);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyAlertableError({
                code: 401,
                description: 'Not authorized',
                error: 'Unauthorized',
            }),
        );
    });

    it('Should execute cache strategy if one is defined', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn();
        const mockCacheStrategy = vi.fn().mockImplementation((c, supplier) => supplier());
        const routeDefinition = {
            name: 'getKeys',
            cacheStrategy: mockCacheStrategy,
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(204);
        expect(mockCacheStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(204);
    });

    it('Should gracefuly handle unknown errors', async () => {
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockRejectedValue(new Error('Oops...'));
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        const response = await router.handler.fetch(request, env, ctx);
        await waitOnExecutionContext(ctx);

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(500);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toBe(500);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.body).toEqual(
            new FirmlyError({
                code: 500,
                description: 'Unexpected server error.',
                error: 'Unexpected',
            }),
        );
    });

    it('Should correctly add metrics to the tracer when available', async () => {
        const addDataMock = vi.fn();
        const ctx = createExecutionContext();
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            tracer: {
                addData: addDataMock,
                updateName: vi.fn(),
                setName: vi.fn(),
                setStatus: vi.fn(),
                recordException: vi.fn(),
            },
            req: {
                method: 'GET',
                headers: new Map(),
                params: {
                    param: 'value',
                },
            },
            res: {
                headers: new Map(),
            },
            ctx: {
                waitUntil: vi.fn(),
            },
            logs: [],
        });

        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockRejectedValue(new Error('Oops...'));
        router.registerRoutes([
            {
                name: 'getKeys',
                auth: (context) => {
                    context.authInfo = {
                        deviceid: 'deviceId',
                        sub: 'partner',
                    };
                },
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys?param=value');
        const response = await router.handler.fetch(request, env, {
            ...ctx,
            waitUntil: vi.fn(),
        });

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(500);

        const addDataCalls = addDataMock.mock.calls;
        console.log(addDataCalls);

        expect(addDataCalls[0][0].path).toEqual('/api/v1/common/discovery/keys');
        expect(addDataCalls[0][0].instance_id).toBeDefined();
        expect(addDataCalls[0][0].method).toEqual('GET');
        expect(addDataCalls[0][0].params).toEqual({ param: 'value' });

        expect(addDataCalls[1][0].device_id).toEqual('deviceId');
        expect(addDataCalls[1][0].partner).toEqual('partner');

        expect(addDataCalls[2][0]['error.code']).toEqual(500);
        expect(addDataCalls[2][0]['error.description']).toEqual('Unexpected server error.');
        expect(addDataCalls[2][0]['error.error']).toEqual('Unexpected');
    });

    it('Should correctly add console statements to the tracer when available', async () => {
        const logSpy = vi.spyOn(console, 'log');
        const warnSpy = vi.spyOn(console, 'warn');
        const debugSpy = vi.spyOn(console, 'debug');
        const errorSpy = vi.spyOn(console, 'error');
        const infoSpy = vi.spyOn(console, 'info');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            tracer: {
                setName: vi.fn(),
                addData: vi.fn(),
                updateName: vi.fn(),
                setStatus: vi.fn(),
            },
            req: {
                method: 'GET',
            },
            res: {
                headers: {},
            },
            logs: [],
            ctx: {
                waitUntil: vi.fn(),
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockImplementation(() => {
            console.log('log');
            console.warn('warn');
            console.debug('debug');
            console.error('error');
            console.info('info');
        });
        router.registerRoutes([
            {
                name: 'getKeys',
                auth: (context) => {
                    context.authInfo = {
                        deviceid: 'deviceId',
                        sub: 'partner',
                    };
                },
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        await router.handler.fetch(request, env, {
            ...ctx,
            waitUntil: vi.fn(),
        });
        await waitOnExecutionContext(ctx);

        expect(logSpy).toHaveBeenCalledTimes(1);
        expect(logSpy.mock.calls[0][0]).toEqual('log');
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy.mock.calls[0][0]).toEqual('warn');
        expect(debugSpy).toHaveBeenCalledTimes(1);
        expect(debugSpy.mock.calls[0][0]).toEqual('debug');
        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy.mock.calls[0][0]).toEqual('error');

        expect(infoSpy).toHaveBeenCalledTimes(3);
        expect(infoSpy.mock.calls[0][3]).toEqual({ route: 'getKeys' });
        expect(infoSpy.mock.calls[1][0]).toEqual('info');
    });

    it('Should report API errors to the tracer', async () => {
        const mockedContext = {
            tracer: {
                updateName: vi.fn(),
                setStatus: vi.fn(),
                addData: vi.fn(),
                recordException: vi.fn(),
            },
            logs: [],
            ctx: {
                waitUntil: vi.fn(),
            },
            res: {
                headers: new Map(),
            },
        };
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(mockedContext);
        const router = new Router('name', 'version');
        const error = new Error('Oops...');
        const handler = vi.fn().mockRejectedValue(error);
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const ctx = createExecutionContext();
        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        await router.handler.fetch(request, env, {
            ...ctx,
            waitUntil: vi.fn(),
        });

        expect(mockedContext.tracer.setStatus).toHaveBeenCalledTimes(1);
        expect(mockedContext.tracer.setStatus.mock.calls[0][0].code).toEqual(2);
        expect(mockedContext.tracer.addData).toHaveBeenCalledTimes(3);
        expect(mockedContext.tracer.addData.mock.calls[2][0]['error.code']).toEqual(500);
        expect(mockedContext.tracer.addData.mock.calls[2][0]['error.description']).toEqual('Unexpected server error.');
        expect(mockedContext.tracer.addData.mock.calls[2][0]['error.error']).toEqual('Unexpected');
    });

    it('Should throw error when the environment is local', async () => {
        const router = new Router('name', 'version');
        const error = new Error('Oops...');
        const handler = vi.fn().mockRejectedValue(error);
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const ctx = createExecutionContext();
        await expect(
            router.handler.fetch(
                request,
                {
                    ...env,
                    FIRMLY_ENV: 'local',
                },
                ctx,
            ),
        ).rejects.toBe(error);
    });

    it('Should not crash if a optional body is not provided', async () => {
        const ctx = createExecutionContext();
        vi.spyOn(cloudflareRouterMock, 'createContext');
        vi.spyOn(cloudflareRouterMock, 'formatResponse');

        const router = new Router('name', 'version');
        const handler = vi.fn().mockReturnValue();
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['POST'],
                path: '/api/v1/common/discovery/keys',
                schema: {
                    input: {
                        body: optional(
                            object({
                                bodyParam: optional(trimmed(string())),
                                bodyParam2: optional(
                                    object({
                                        something: string(),
                                    }),
                                ),
                            }),
                        ),
                    },
                },
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
            method: 'POST',
        });
        const response = await router.handler.fetch(request, env, ctx);

        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(response.status).toEqual(204);
    });

    describe('Cors Module', () => {
        it('Should correctly allow all domains', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'OPTIONS',
                headers: new Map([['origin', 'https://origin.com']]),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://origin.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual('GET');
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });

        it('Should correctly allow only certain domains', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'OPTIONS',
                headers: new Map([['origin', 'https://allowed.com']]),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://allowed.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual('GET');
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });

        it('Should block if the domain is not in the list', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'OPTIONS',
                headers: new Map([['origin', 'https://not-allowed.com']]),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(403);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual(null);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        });

        it('Should add headers to non OPTIONS request when allowed', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'GET',
                headers: new Map([['origin', 'https://allowed.com']]),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://allowed.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual('GET');
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });

        it('Should not add headers to non OPTIONS request when not allowed', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'GET',
                headers: new Headers({ origin: 'https://not-allowed.com' }),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual(null);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        });

        it('Should be returned for authentication errors', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    auth: (context) => {
                        console.log('auth', JSON.stringify(context, Object.getOwnPropertyNames(context)));
                        throw ErrorUnauthorized;
                    },
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'GET',
                headers: new Map([['origin', 'https://allowed.com']]),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(401);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://allowed.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual('GET');
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });

        it('Should merge multiple routes', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'get-keys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
                {
                    name: 'put-keys',
                    methods: ['PUT'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
                {
                    name: 'post-keys',
                    methods: ['POST'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'OPTIONS',
                headers: new Headers({ origin: 'https://origin.com' }),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://origin.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual(['POST', 'PUT', 'GET'].join(', '));
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });

        it('Should merge multiple routes with multiple paths', async () => {
            vi.spyOn(cloudflareRouterMock, 'createContext');
            vi.spyOn(cloudflareRouterMock, 'formatResponse');

            const corsModule = await import('../../../server/cors.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'get-keys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    paths: ['/api/v1/common/discovery/keys'],
                    handler,
                },
                {
                    name: 'put-keys',
                    methods: ['PUT'],
                    corsStrategy: corsModule.allowAllDomains(),
                    paths: ['/api/v1/common/discovery/keys'],
                    handler,
                },
            ]);

            const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys', {
                method: 'PUT',
                headers: new Headers({ origin: 'https://origin.com' }),
            });
            const ctx = createExecutionContext();
            const response = await router.handler.fetch(request, env, ctx);

            expect(response.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://origin.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual(['PUT', 'GET'].join(', '));
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual(
                'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
            );
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });
    });
});
