import { jest } from '@jest/globals';
import { integer, string, object, min, max, trimmed, coerce, optional } from '../../schema/definitions.js';
import * as originalCloudflareRouter from '../../platforms/cloudflare/router.js';
import { FirmlyAlertableError, ErrorUnauthorized, FirmlyError } from '../../errors.js';

describe('Router', () => {
    it('Should successfuly register routes and return 204 if there is no body', async () => {
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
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
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should return 200 when there is a body', async () => {
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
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
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            formatResponse: jest.fn().mockReturnValue('ErrorResponse'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            formatResponse: jest.fn().mockReturnValue('ErrorResponse'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
        router.registerRoutes([
            {
                name: 'getKeys',
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(rawContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(rawContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(rawContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                second: 2,
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
                env: {
                    VALIDATE_OUTPUT_SCHEMA: true,
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                third: ' not a trimmed string ',
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: 1,
                third: ' not a trimmed string ',
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                env: {
                    VALIDATE_OUTPUT_SCHEMA: true,
                },
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue({
            someResponseObject: {
                first: '1',
                second: '2',
                third: ' not a trimmed string ',
            },
        });
        router.registerRoutes([
            {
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
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
        const mockAuthStrategy = jest.fn();
        router.registerRoutes([
            {
                name: 'getKeys',
                auth: mockAuthStrategy,
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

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
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should stop the flow if the auth strategy fails', async () => {
        const waitUntilFunction = jest.fn();
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
                ctx: {
                    waitUntil: waitUntilFunction,
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
        const mockAuthStrategy = jest.fn().mockRejectedValue(
            new FirmlyAlertableError({
                code: 401,
                description: 'Not authorized',
                error: 'Unauthorized',
            }),
        );
        router.registerRoutes([
            {
                name: 'getKeys',
                auth: mockAuthStrategy,
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn();
        const mockCacheStrategy = jest.fn().mockImplementation((c, supplier) => supplier());
        router.registerRoutes([
            {
                name: 'getKeys',
                cacheStrategy: mockCacheStrategy,
                methods: ['GET'],
                path: '/api/v1/common/discovery/keys',
                handler,
            },
        ]);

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
            res: {
                status: 204,
                headers: {},
            },
        });
    });

    it('Should gracefuly handle unknown errors', async () => {
        const waitUntilFunction = jest.fn();

        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                res: {
                    headers: {},
                },
                ctx: {
                    waitUntil: waitUntilFunction,
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));
        jest.unstable_mockModule('../../alerts/teams.js', () => ({
            postAlertToTeams: jest.fn(),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockRejectedValue(new Error('Oops...'));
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
        const response = await router.handler.fetch(request, {}, {});

        expect(response).toBe('Response');
        expect(handler).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            ctx: {
                waitUntil: waitUntilFunction,
            },
            res: {
                status: 500,
                body: new FirmlyError({
                    code: 500,
                    description: 'Unexpected server error.',
                    error: 'Unexpected',
                }),
                headers: {},
            },
        });
    });

    it('Should correctly add metrics to the tracer when available', async () => {
        const addDataMock = jest.fn();
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                tracer: {
                    addData: addDataMock,
                    setName: jest.fn(),
                },
                req: {
                    method: 'GET',
                },
                res: {
                    headers: {},
                },
                ctx: {
                    waitUntil: jest.fn(),
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));
        jest.unstable_mockModule('../../platforms/cloudflare/common.js', () => ({
            getInstanceId: jest.fn().mockReturnValue('123456'),
        }));
        jest.unstable_mockModule('../../alerts/teams.js', () => ({
            postAlertToTeams: jest.fn(),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockRejectedValue(new Error('Oops...'));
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
                waitUntil: jest.fn(),
            },
        );

        expect(addDataMock).toHaveBeenCalledTimes(2);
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

    it('Should correctly add console statements to the tracer when available', async () => {
        const logSpy = jest.spyOn(console, 'log');
        const warnSpy = jest.spyOn(console, 'warn');
        const debugSpy = jest.spyOn(console, 'debug');
        const errorSpy = jest.spyOn(console, 'error');
        const infoSpy = jest.spyOn(console, 'info');
        const logMock = jest.fn();
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
                tracer: {
                    log: logMock,
                    setName: jest.fn(),
                },
                req: {
                    method: 'GET',
                },
                res: {
                    headers: {},
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockImplementation(() => {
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

        const request = {
            method: 'GET',
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        };
        await router.handler.fetch(request, {}, {});

        expect(logSpy).toHaveBeenCalledTimes(1);
        expect(logSpy).toHaveBeenCalledWith('log');
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy).toHaveBeenCalledWith('warn');
        expect(debugSpy).toHaveBeenCalledTimes(1);
        expect(debugSpy).toHaveBeenCalledWith('debug');
        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalledWith('error');
        expect(infoSpy).toHaveBeenCalledTimes(1);
        expect(infoSpy).toHaveBeenCalledWith('info');
        expect(logMock).toHaveBeenCalledTimes(5);
        expect(logMock).toHaveBeenCalledWith(['log']);
        expect(logMock).toHaveBeenCalledWith(['warn']);
        expect(logMock).toHaveBeenCalledWith(['debug']);
        expect(logMock).toHaveBeenCalledWith(['error']);
        expect(logMock).toHaveBeenCalledWith(['info']);
    });

    it('Should report API errors to the tracer', async () => {
        const mockedContext = {
            tracer: {
                setName: jest.fn(),
                setError: jest.fn(),
            },
            ctx: {
                waitUntil: jest.fn(),
            },
            res: {
                headers: {},
            },
        };
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(mockedContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));
        jest.unstable_mockModule('../../alerts/teams.js', () => ({
            postAlertToTeams: jest.fn(),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const error = new Error('Oops...');
        const handler = jest.fn().mockRejectedValue(error);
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
                waitUntil: jest.fn(),
            },
        );

        expect(mockedContext.tracer.setError).toHaveBeenCalledTimes(1);
        expect(mockedContext.tracer.setError).toHaveBeenCalledWith(error);
    });

    it('Should throw error when the environment is local', async () => {
        const mockedContext = {
            tracer: {
                setName: jest.fn(),
                setError: jest.fn(),
            },
            env: {
                FIRMLY_ENV: 'local',
            },
            res: {
                headers: {},
            },
        };
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(mockedContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const error = new Error('Oops...');
        const handler = jest.fn().mockRejectedValue(error);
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
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue(rawContext),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('name', 'version');
        const handler = jest.fn().mockReturnValue();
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
        const response = await router.handler.fetch(request, {}, {});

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
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                // createContext: jest.fn().mockReturnValue({
                //     res: {
                //         headers: {},
                //     },
                // }),
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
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
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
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
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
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
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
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
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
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
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                createContext: jest.fn().mockReturnValue({
                    req: {
                        headers: {
                            origin: 'https://origin.com',
                        },
                    },
                    res: {
                        headers: {},
                    },
                }),
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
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

            expect(response).toBe('Response');
            expect(handler).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.createContext).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
                req: {
                    headers: {
                        origin: 'https://origin.com',
                    },
                },
                res: {
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Headers':
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
                        'Access-Control-Allow-Methods': 'GET',
                        'Access-Control-Allow-Origin': 'https://origin.com',
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                        Vary: 'Origin, Accept-Encoding',
                    },
                },
            });
        });

        it('Should not add headers to non OPTIONS request when not allowed', async () => {
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                createContext: jest.fn().mockReturnValue({
                    req: {
                        headers: new Map([['origin', 'https://notallowed.com']]),
                    },
                    res: {
                        headers: {},
                    },
                }),
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
            router.registerRoutes([
                {
                    name: 'getKeys',
                    methods: ['GET'],
                    corsStrategy: corsModule.allowDomains([/https?:\/\/allowed.com/]),
                    path: '/api/v1/common/discovery/keys',
                    handler,
                },
            ]);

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
                req: {
                    headers: new Map([['origin', 'https://notallowed.com']]),
                },
                res: {
                    status: 204,
                    headers: {},
                },
            });
        });

        it('Should be returned for authentication errors', async () => {
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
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
                    waitUntil: jest.fn(),
                },
            );

            expect(response).toBe('Response');
            expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledTimes(1);
            expect(Object.fromEntries(cloudflareRouterMock.formatResponse.mock.calls[0][0].res.rawHeaders.entries())).toEqual({
                'access-control-allow-headers':
                    'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
                'access-control-allow-methods': 'GET',
                'access-control-allow-origin': 'https://origin.com',
                'access-control-allow-credentials': 'true',
                'access-control-expose-headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                vary: 'Origin, Accept-Encoding',
            });
        });

        it('Should merge multiple routes', async () => {
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                formatResponse: jest.fn().mockReturnValue('Response'),
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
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
                            'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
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
            const formatResponseMock = jest.fn().mockReturnValue('Response');
            const cloudflareRouterMock = {
                ...originalCloudflareRouter,
                formatResponse: formatResponseMock,
            };
            jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
            jest.unstable_mockModule('../../server/metrics.js', () => ({
                default: jest.fn().mockImplementation((name, version, entry) => entry),
            }));

            const corsModule = await import('../../server/cors.js');
            const { default: Router } = await import('../../server/router.js');
            const router = new Router('name', 'version');
            const handler = jest.fn();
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
                        'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type',
                    'Access-Control-Allow-Methods': 'PUT, GET',
                    'Access-Control-Allow-Origin': 'https://origin.com',
                    'Access-Control-Allow-Credentials': 'true',
                    'Access-Control-Expose-Headers': 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count',
                    Vary: 'Origin, Accept-Encoding',
                }),
            );
        });
    });
});
