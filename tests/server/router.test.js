import { jest } from '@jest/globals';
import createContextMock from '../mocks/context.js';
import { integer, string, object, min, max, trimmed, coerce } from '../../schema/definitions.js';
import * as originalCloudflareRouter from '../../platforms/cloudflare/router.js';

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
        const router = new Router('version');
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
        const router = new Router('version');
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
        const router = new Router('version');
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
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            method: 'GET',
            params: {},
            query: {},
            res: {
                body: {
                    code: 404,
                    description: 'This route was not found in this server.',
                    error: 'RouteNotFound',
                },
                status: 404,
            },
            url: 'https://api.firmly.ai/unknown/route',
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
        const router = new Router('version');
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
        expect(cloudflareRouterMock.formatResponse).toHaveBeenCalledWith({
            method: 'POST',
            params: {},
            query: {},
            res: {
                body: {
                    code: 404,
                    description: 'This route was not found in this server.',
                    error: 'RouteNotFound',
                },
                status: 404,
            },
            url: 'https://api.firmly.ai/api/v1/common/discovery/keys',
        });
    });

    it('Should validate input schema (URL)', async () => {
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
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
                    body: {
                        bodyParam: ' not trimmed string ',
                    },
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('version');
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
            req: {
                body: {
                    bodyParam: ' not trimmed string ',
                },
                params: {
                    type: 'keys',
                },
                query: {
                    page: '-1',
                },
            },
            res: {
                body: {
                    code: 400,
                    description: 'At path: type -- Expected an integer, but received: "keys"',
                    error: 'InvalidInputParams',
                },
                status: 400,
            },
        });
    });

    it('Should validate input schema (Query)', async () => {
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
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
                    body: {
                        bodyParam: ' not trimmed string ',
                    },
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('version');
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
            req: {
                body: {
                    bodyParam: ' not trimmed string ',
                },
                params: {
                    type: 'keys',
                },
                query: {
                    page: '-1',
                },
            },
            res: {
                body: {
                    code: 400,
                    description: 'At path: page -- Expected an integer, but received: "-1"',
                    error: 'InvalidInputQuery',
                },
                status: 400,
            },
        });
    });

    it('Should validate input schema (Body)', async () => {
        const cloudflareRouterMock = {
            ...originalCloudflareRouter,
            createContext: jest.fn().mockReturnValue({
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
                    body: {
                        bodyParam: ' not trimmed string ',
                    },
                },
            }),
            formatResponse: jest.fn().mockReturnValue('Response'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/router.js', () => cloudflareRouterMock);
        jest.unstable_mockModule('../../server/metrics.js', () => ({
            default: jest.fn().mockImplementation((name, version, entry) => entry),
        }));

        const { default: Router } = await import('../../server/router.js');
        const router = new Router('version');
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
            req: {
                body: {
                    bodyParam: 'not trimmed string',
                },
                params: {
                    type: 'keys',
                },
                query: {
                    page: 1,
                },
            },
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
        const router = new Router('version');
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
        const router = new Router('version');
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
        const router = new Router('version');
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
        const router = new Router('version');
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
        const router = new Router('version');
        const handler = jest.fn();
        const mockAuthStrategy = jest.fn().mockRejectedValue({
            code: 401,
            description: 'Not authorized',
            error: 'Unauthorized',
        });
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
            res: {
                status: 401,
                body: {
                    code: 401,
                    description: 'Not authorized',
                    error: 'Unauthorized',
                },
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
        const router = new Router('version');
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
        const router = new Router('version');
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
            res: {
                status: 500,
                body: {
                    code: 500,
                    description: 'Unexpected server error',
                    error: 'Unexpected',
                },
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
        const router = new Router('version');
        const handler = jest.fn().mockRejectedValue(new Error('Oops...'));
        router.registerRoutes([
            {
                name: 'getKeys',
                auth: (context) => {
                    context.authInfo = {
                        deviceid: 'deviceId',
                        partner: 'partner',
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

        expect(addDataMock).toHaveBeenCalledTimes(2);
        expect(addDataMock).toHaveBeenCalledWith({
            deviceId: 'deviceId',
            partner: 'partner',
        });
        expect(addDataMock).toHaveBeenCalledWith({
            method: 'GET',
            route_path: '/api/v1/common/discovery/keys',
        });
    });
});
