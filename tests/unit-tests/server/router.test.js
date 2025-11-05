/* eslint-disable no-console */

import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';

import { FirmlyAlertableError, ErrorUnauthorized, FirmlyError } from '../../../errors.js';
import { integer, string, object, min, max, trimmed, coerce, optional } from '../../../schema/definitions.js';
import { RequestTracer } from '../../../server/metrics/honeycomb/request-tracer.js';

vi.mock('../../../platforms/cloudflare/router.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../server/metrics.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../alerts/teams.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../platforms/cloudflare/common.js', async (importOriginal) => ({ ...(await importOriginal()) }));

function unwrapConsole() {
    if (globalThis.originalConsole) {
        globalThis.console = globalThis.originalConsole;
        delete globalThis.originalConsole;
    }
}

beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

afterEach(() => {
    unwrapConsole();
});

describe('Router', () => {
    it('Should successfuly register routes and return 204 if there is no body', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should return 200 when there is a body', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            res: {
                status: 200,
                headers: {},
                body: {
                    someResponseObject: {
                        first: 1,
                        second: 2,
                    },
                },
            },
        });
    });

    it('Should return 404 for unknown routes', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        cloudflareRouterMock.formatResponse = vi.fn().mockReturnValue('ErrorResponse');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/unknown/route',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('ErrorResponse');
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res).toEqual({
            body: new FirmlyError({
                code: 404,
                description: 'This route was not found in this server.',
                error: 'RouteNotFound',
            }),
            headers: {
                'Access-Control-Allow-Headers': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
                'Access-Control-Allow-Origin': '*',
            },
            status: 404,
        });
    });

    it('Should return 404 for unknown methods', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        cloudflareRouterMock.formatResponse = vi.fn().mockReturnValue('ErrorResponse');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = {
            method: 'POST',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('ErrorResponse');
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res).toEqual({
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
        });
    });

    it('Should validate input schema (URL)', async () => {
        const rawContext = {
            res: {
                headers: {},
            },
            req: {
                query: {
                    page: '-1',
                },
                params: {
                    type: 'keys',
                },
                getBody: () => ({
                    bodyParam: ' not trimmed string ',
                }),
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(rawContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            ...rawContext,
            route: routeDefinition,
            res: {
                body: {
                    code: 400,
                    description: 'At path: type -- Expected an integer, but received: "keys"',
                    error: 'InvalidInputParams',
                },
                status: 400,
                headers: {},
            },
        });
    });

    it('Should validate input schema (Query)', async () => {
        const rawContext = {
            res: {
                headers: {},
            },
            req: {
                query: {
                    page: '-1',
                },
                params: {
                    type: 'keys',
                },
                getBody: () => ({
                    bodyParam: ' not trimmed string ',
                }),
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(rawContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            ...rawContext,
            route: routeDefinition,
            res: {
                body: {
                    code: 400,
                    description: 'At path: page -- Expected an integer, but received: "-1"',
                    error: 'InvalidInputQuery',
                },
                status: 400,
                headers: {},
            },
        });
    });

    it('Should validate input schema (Body)', async () => {
        const rawContext = {
            res: {
                headers: {},
            },
            req: {
                query: {
                    page: '1',
                },
                params: {
                    type: 'keys',
                },
                getBody: () => ({
                    bodyParam: ' not trimmed string ',
                }),
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(rawContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            ...rawContext,
            route: routeDefinition,
            res: {
                body: {
                    someResponseObject: {
                        first: 1,
                        second: 2,
                    },
                },
                status: 200,
                headers: {},
            },
        });
    });

    it('Should validate output schema', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
            env: {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            env: {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
            res: {
                body: {
                    code: 400,
                    description: 'At path: someResponseObject.second -- Expected an integer, but received: undefined',
                    error: 'InvalidReturnValue',
                },
                status: 400,
                headers: {},
            },
        });
    });

    it('Should validate output schema (log Only)', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            res: {
                body: {
                    someResponseObject: {
                        first: 1,
                        third: ' not a trimmed string ',
                    },
                },
                headers: {},
                status: 200,
            },
        });
    });

    it('Should force formats in output schema', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            env: {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            env: {
                VALIDATE_OUTPUT_SCHEMA: true,
            },
            res: {
                body: {
                    someResponseObject: {
                        first: 1,
                        second: 2,
                        third: 'not a trimmed string',
                    },
                },
                status: 200,
                headers: {},
            },
        });
    });

    it('Should execute auth strategy', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(mockAuthStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should stop the flow if the auth strategy fails', async () => {
        const waitUntilFunction = vi.fn();
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
            ctx: {
                waitUntil: waitUntilFunction,
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(mockAuthStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(0);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            ctx: {
                waitUntil: waitUntilFunction,
            },
            res: {
                status: 401,
                body: new FirmlyAlertableError({
                    code: 401,
                    description: 'Not authorized',
                    error: 'Unauthorized',
                }),
                headers: {},
            },
        });
    });

    it('Should execute cache strategy if one is defined', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(mockCacheStrategy).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            appName: 'name',
            appVersion: 'version',
            postAlertToTeams: expect.any(Function),
            route: routeDefinition,
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should gracefuly handle unknown errors', async () => {
        const waitUntilFunction = vi.fn();
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
            ctx: {
                waitUntil: waitUntilFunction,
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn().mockRejectedValue(new Error('Oops...'));
        const routeDefinition = {
            name: 'getKeys',
            methods: ['GET'],
            path: '/api/v1/common/discovery/keys',
            handler,
        };
        router.registerRoutes([routeDefinition]);

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(request, {}, {});

        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith(
            expect.objectContaining({
                res: expect.objectContaining({
                    status: 500,
                    body: expect.objectContaining({
                        code: 500,
                        error: 'Unexpected',
                    }),
                }),
            }),
        );
    });

    it('Should correctly add metrics to the tracer when available', async () => {
        const addDataMock = vi.fn();
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            tracer: {
                addData: addDataMock,
                setName: vi.fn(),
            },
            req: {
                method: 'GET',
            },
            res: {
                headers: {},
            },
            ctx: {
                waitUntil: vi.fn(),
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);
        vi.spyOn(await import('../../../platforms/cloudflare/common.js'), 'getInstanceId').mockReturnValue('123456');
        vi.spyOn(await import('../../../alerts/teams.js'), 'postAlertToTeams').mockReturnValue('Response');

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(
            request,
            {},
            {
                waitUntil: vi.fn(),
            },
        );

        expect(addDataMock).toHaveBeenCalledTimes(3);
        expect(addDataMock).toHaveBeenCalledWith({
            device_id: 'deviceId',
            partner: 'partner',
        });
        expect(addDataMock).toHaveBeenCalledWith({
            method: 'GET',
            instance: '123456',
            route: '/api/v1/common/discovery/keys',
        });
    });

    it('Should add trace properties to the tracer when available', async () => {
        const addDataMock = vi.fn();
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            tracer: {
                addData: addDataMock,
                setName: vi.fn(),
            },
            traceProperties: {
                ec_token: 'EC123456789',
            },
            req: {
                method: 'GET',
            },
            res: {
                headers: {},
            },
            ctx: {
                waitUntil: vi.fn(),
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);
        vi.spyOn(await import('../../../platforms/cloudflare/common.js'), 'getInstanceId').mockReturnValue('123456');
        vi.spyOn(await import('../../../alerts/teams.js'), 'postAlertToTeams').mockReturnValue('Response');

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(
            request,
            {},
            {
                waitUntil: vi.fn(),
            },
        );

        expect(addDataMock).toHaveBeenCalledWith({
            device_id: 'deviceId',
            partner: 'partner',
            ec_token: 'EC123456789',
        });
    });

    it('Should correctly add console statements to the tracer when available', async () => {
        const logSpy = vi.spyOn(console, 'log');
        const warnSpy = vi.spyOn(console, 'warn');
        const debugSpy = vi.spyOn(console, 'debug');
        const errorSpy = vi.spyOn(console, 'error');
        const infoSpy = vi.spyOn(console, 'info');
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        const tracer = new RequestTracer(
            new Request({
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
            }),
            {},
            'name',
        );
        vi.spyOn(tracer, 'log');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            tracer,
            req: {
                method: 'GET',
            },
            res: {
                headers: {},
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        async function handler() {
            console.log('log', 'Hello');
            console.warn('warn', 'Test object', { a: 1 });
            console.debug('debug');
            console.error('error');
            console.info('info');
        }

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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(request, {}, {});

        expect(logSpy).toHaveBeenCalledWith('log', 'Hello');
        expect(warnSpy).toHaveBeenCalledWith('warn', 'Test object', { a: 1 });
        expect(debugSpy).toHaveBeenCalledWith('debug');
        expect(errorSpy).toHaveBeenCalledWith('error');
        expect(infoSpy).toHaveBeenCalledWith('info');
        expect(tracer.log).toHaveBeenCalledTimes(5);
        expect(tracer.log).toHaveBeenCalledWith('log', 'Hello');
        expect(tracer.log).toHaveBeenCalledWith('warn', 'Test object', { a: 1 });
        expect(tracer.log).toHaveBeenCalledWith('debug');
        expect(tracer.log).toHaveBeenCalledWith('error');
        expect(tracer.log).toHaveBeenCalledWith('info');
        expect(tracer.data.logs.length).toBe(5);
        expect(tracer.data.logs[0]).toEqual(['log', 'Hello']);
        expect(tracer.data.logs[1]).toEqual(['warn', 'Test object', { a: 1 }]);
        expect(tracer.data.logs[2]).toEqual(['debug']);
        expect(tracer.data.logs[3]).toEqual(['error']);
        expect(tracer.data.logs[4]).toEqual(['info']);
        unwrapConsole();
    });

    it('Should separate logs from multiple requests in parallel', async () => {
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        const tracer = new RequestTracer(
            new Request({
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
            }),
            {},
            'name',
        );

        afterEach(() => {
            tracer.unwrapConsole();
        });

        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = async function hand() {
            // // This forces the initialization of the tracer and metrics in parallel
            await new Promise((resolve) => setTimeout(resolve, 100));

            // // This log line is important for the test below
            console.log('unique log in console');
        };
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
        const env = {
            HONEYCOMB_API_KEY: '123456',
            HONEYCOMB_DATASET: 'test',
        };
        const ctx = {
            waitUntil: vi.fn(),
        };

        const honeycombTraces = [];
        vi.spyOn(global, 'fetch').mockImplementation((url, options) => {
            honeycombTraces.push(options.body);
        });

        await Promise.all([router.handler.fetch(request, env, ctx), router.handler.fetch(request, env, ctx)]);

        expect(honeycombTraces).toHaveLength(2);
        const uniqueLogsRequest1 = JSON.parse(honeycombTraces[0])[0].data.logs?.filter((log) => log[0] === 'unique log in console') || [];
        const uniqueLogsRequest2 = JSON.parse(honeycombTraces[1])[0].data.logs?.filter((log) => log[0] === 'unique log in console') || [];
        expect(uniqueLogsRequest1).toHaveLength(1);
        expect(uniqueLogsRequest2).toHaveLength(1);
    });

    it('Should not send console logs to Honeycomb when noTrace is enabled', async () => {
        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = async function hand() {
            console.log('This log should not be sent to tracer');
            console.info('This info should not be sent to tracer');
        };
        router.registerRoutes([
            {
                name: 'getKeys',
                noTrace: true,
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = new Request('https://api.firmly.ai/api/v1/common/discovery/keys');
        const env = {
            HONEYCOMB_API_KEY: '123456',
            HONEYCOMB_DATASET: 'test',
        };
        const ctx = {
            waitUntil: vi.fn(),
        };

        const honeycombTraces = [];
        vi.spyOn(global, 'fetch').mockImplementation((url, options) => {
            honeycombTraces.push(options.body);
        });

        await router.handler.fetch(request, env, ctx);

        // Verify that NO trace was sent to Honeycomb when noTrace is enabled
        expect(honeycombTraces).toHaveLength(0);
    });

    it('Should report API errors to the tracer', async () => {
        const mockedContext = {
            tracer: {
                setName: vi.fn(),
                setError: vi.fn(),
            },
            ctx: {
                waitUntil: vi.fn(),
            },
            res: {
                headers: {},
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(mockedContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);
        (await import('../../../alerts/teams.js')).postAlertToTeams = vi.fn();

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(
            request,
            {},
            {
                waitUntil: vi.fn(),
            },
        );

        expect(mockedContext.tracer.setError).toHaveBeenCalledTimes(1);
        expect(mockedContext.tracer.setError).toHaveBeenCalledWith(error);
    });

    it('Should throw error when the environment is local', async () => {
        const mockedContext = {
            tracer: {
                setName: vi.fn(),
                setError: vi.fn(),
            },
            env: {
                FIRMLY_ENV: 'local',
            },
            res: {
                headers: {},
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(mockedContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await expect(router.handler.fetch(request, {}, {})).rejects.toBe(error);
    });

    it('Should not crash if a optional body is not provided', async () => {
        const rawContext = {
            res: {
                headers: {},
            },
            req: {
                query: {},
                params: {},
                getBody: () => null,
            },
        };
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue(rawContext);
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        const { default: Router } = await import('../../../server/router.js');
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

        const request = {
            method: 'POST',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(request, {}, {});

        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            ...rawContext,
            res: {
                body: undefined,
                headers: {},
                status: 204,
            },
        });
    });

    describe('Cors Module', () => {
        it('Should correctly allow all domains', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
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

            const request = {
                method: 'OPTIONS',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            // expect(handler).toHaveBeenCalledTimes(1);
            // expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                res: {
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Headers':
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                        'Access-Control-Allow-Methods': 'GET',
                        'Access-Control-Allow-Origin': 'https://origin.com',
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                        Vary: 'Origin, Accept-Encoding',
                    },
                },
            });
        });

        it('Should correctly allow only certain domains', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains({ urlListPatterns: [/https?:\/\/allowed.com/] }),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = {
                method: 'OPTIONS',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://allowed.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                res: {
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Headers':
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                        'Access-Control-Allow-Methods': 'GET',
                        'Access-Control-Allow-Origin': 'https://allowed.com',
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                        Vary: 'Origin, Accept-Encoding',
                    },
                },
            });
        });

        it('Should block if the domain is not in the list', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains({ urlListPatterns: [/https?:\/\/allowed.com/] }),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = {
                method: 'OPTIONS',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://not-allowed.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                res: {
                    status: 403,
                },
            });
        });

        it('Should add headers to non OPTIONS request when allowed', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
                req: {
                    headers: {
                        origin: 'https://origin.com',
                    },
                },
                res: {
                    headers: {},
                },
            });
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            const routeDefinition = {
                name: 'getKeys',
                methods: ['GET'],
                corsStrategy: corsModule.allowAllDomains(),
                path: '/api/v1/common/discovery/keys',
                handler,
            };
            router.registerRoutes([routeDefinition]);

            const request = {
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(handler).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                appName: 'name',
                appVersion: 'version',
                postAlertToTeams: expect.any(Function),
                req: {
                    headers: {
                        origin: 'https://origin.com',
                    },
                },
                res: {
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Headers':
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                        'Access-Control-Allow-Methods': 'GET',
                        'Access-Control-Allow-Origin': 'https://origin.com',
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                        Vary: 'Origin, Accept-Encoding',
                    },
                },
                route: routeDefinition,
            });
        });

        it('Should not add headers to non OPTIONS request when not allowed', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
                req: {
                    headers: new Map([['origin', 'https://notallowed.com']]),
                },
                res: {
                    headers: {},
                },
            });
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            const routeDefinition = {
                name: 'getKeys',
                methods: ['GET'],
                corsStrategy: corsModule.allowDomains({ urlListPatterns: [/https?:\/\/allowed.com/] }),
                path: '/api/v1/common/discovery/keys',
                handler,
            };
            router.registerRoutes([routeDefinition]);

            const request = {
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://notallowed.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(handler).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                appName: 'name',
                appVersion: 'version',
                postAlertToTeams: expect.any(Function),
                req: {
                    headers: new Map([['origin', 'https://notallowed.com']]),
                },
                res: {
                    status: 204,
                    headers: {},
                },
                route: routeDefinition,
            });
        });

        it('Should be returned for authentication errors', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    auth: () => {
                        throw ErrorUnauthorized;
                    },
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = {
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(
                request,
                {},
                {
                    waitUntil: vi.fn(),
                },
            );

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(Object.fromEntries(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.rawHeaders.entries())).toEqual({
                'access-control-allow-headers':
                    'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                'access-control-allow-methods': 'GET',
                'access-control-allow-origin': 'https://origin.com',
                'access-control-allow-credentials': 'true',
                'access-control-expose-headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                vary: 'Origin, Accept-Encoding',
            });
        });

        it('Should merge multiple routes', async () => {
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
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

            const request = {
                method: 'OPTIONS',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                res: {
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Headers':
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                        'Access-Control-Allow-Methods': 'POST, PUT, GET',
                        'Access-Control-Allow-Origin': 'https://origin.com',
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                        Vary: 'Origin, Accept-Encoding',
                    },
                },
            });
        });

        it('Should merge multiple routes with multiple paths', async () => {
            const formatResponseMock = vi.fn().mockReturnValue('Response');
            const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
            vi.spyOn(cloudflareRouterMock, 'formatResponse').mockImplementation(formatResponseMock);
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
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

            const request = {
                method: 'PUT',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse.mock.calls[0]?.[0]?.res).toBeTruthy();
            expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.status).toEqual(204);
            expect(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.rawHeaders).toEqual(
                new Headers({
                    'Access-Control-Allow-Headers':
                        'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
                    'Access-Control-Allow-Methods': 'PUT, GET',
                    'Access-Control-Allow-Origin': 'https://origin.com',
                    'Access-Control-Allow-Credentials': 'true',
                    'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                    Vary: 'Origin, Accept-Encoding',
                }),
            );
        });

        it('Should work when returning a JS-native Response object', async () => {
            const metricsMock = await import('../../../server/metrics.js');
            vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

            const corsModule = await import('../../../server/cors.js');
            const { default: Router } = await import('../../../server/router.js');
            const router = new Router('name', 'version');
            const handler = vi.fn().mockReturnValue(new Response('Hello, world!'));
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowAllDomains(),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

            const request = {
                method: 'GET',
                url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
                headers: new Map([['origin', 'https://origin.com']]),
            };
            const response = await router.handler.fetch(request, {}, {});

            expect(response).toBeInstanceOf(Response);
            expect(response.status).toEqual(200);
            await expect(response.text()).resolves.toEqual('Hello, world!');
            expect(response.headers.get('Access-Control-Allow-Headers')).toEqual(
                'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host',
            );
            expect(response.headers.get('Access-Control-Allow-Methods')).toEqual('GET');
            expect(response.headers.get('Access-Control-Allow-Origin')).toEqual('https://origin.com');
            expect(response.headers.get('Access-Control-Allow-Credentials')).toEqual('true');
            expect(response.headers.get('Access-Control-Expose-Headers')).toEqual('cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count');
            expect(response.headers.get('Vary')).toEqual('Accept-Encoding');
        });
    });

    it('Should generate JWT claims analytics correctly', async () => {
        const consoleInfoSpy = vi.spyOn(console, 'info');
        const cloudflareRouterMock = await import('../../../platforms/cloudflare/router.js');
        const mockClaims = {
            deviceid: 'test-device-id',
            appid: 'test-app-id',
            sub: 'test-sub',
            iss: 'test-iss',
        };

        vi.spyOn(cloudflareRouterMock, 'createContext').mockReturnValue({
            res: {
                headers: {},
            },
            request: {
                headers: new Map([
                    ['user-agent', 'test-agent'],
                    ['x-real-ip', '127.0.0.1'],
                    ['cf-connecting-ip', '127.0.0.1'],
                    ['x-forwarded-for', '127.0.0.1'],
                ]),
                cf: { country: 'US' },
            },
        });
        vi.spyOn(cloudflareRouterMock, 'formatResponse').mockReturnValue('Response');
        const metricsMock = await import('../../../server/metrics.js');
        vi.spyOn(metricsMock, 'default').mockImplementation((name, version, entry) => entry);

        // Mock getCookieValue and decodeJwt
        const cookieManagerMock = await import('../../../clients/cookie-manager.js');
        const jwtMock = await import('../../../auth/jwt.js');
        vi.spyOn(cookieManagerMock, 'getCookieValue').mockReturnValue('mock-token');
        vi.spyOn(jwtMock, 'decodeJwt').mockReturnValue(mockClaims);

        const { default: Router } = await import('../../../server/router.js');
        const router = new Router('name', 'version');
        const handler = vi.fn();
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(request, {}, {});

        // Verify the analytics call (second call)
        expect(consoleInfoSpy).toHaveBeenNthCalledWith(
            2,
            'cf:ta:{"country":"US"}',
            'ua:ta:test-agent',
            'x-real-ip:ta:127.0.0.1',
            'cf-connecting-ip:ta:127.0.0.1',
            'x-forwarded-for:ta:127.0.0.1',
            'deviceid:ta:test-device-id',
            'appid:ta:test-app-id',
            'sub:ta:test-sub',
            'iss:ta:test-iss',
            'fbwindow:ta:mock-token',
            'analytics',
        );
    });
});
