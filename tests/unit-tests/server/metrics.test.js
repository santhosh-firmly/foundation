import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/metrics/honeycomb/wrappers/module-wrapper.js', async (importOriginal) => ({ ...(await importOriginal()) }));
vi.mock('../../../platforms/cloudflare/router.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Metrics', () => {
    it('Should wrap the request entry point successfuly', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).toHaveBeenCalled();
        expect(wrappedFetch.fetch).toHaveBeenCalledTimes(1);
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: [
                    'authorization',
                    'cookie',
                    'x-hava-alpa',
                    'x-firmly-authorization',
                    'x-firmly-key',
                    'x-firmly-auth',
                    'cf-access-client-secret',
                    'firmly_auth_token',
                ],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_API_KEY is not set', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: [
                    'authorization',
                    'cookie',
                    'x-hava-alpa',
                    'x-firmly-authorization',
                    'x-firmly-key',
                    'x-firmly-auth',
                    'cf-access-client-secret',
                    'firmly_auth_token',
                ],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_DATASET is not set', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: [
                    'authorization',
                    'cookie',
                    'x-hava-alpa',
                    'x-firmly-authorization',
                    'x-firmly-key',
                    'x-firmly-auth',
                    'cf-access-client-secret',
                    'firmly_auth_token',
                ],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });

    it('Should wrap the request entry point in local env with debug header even without Honeycomb keys', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        // Request with debug header
        const request = {
            headers: {
                get: vi.fn().mockImplementation((name) => {
                    if (name === 'x-firmly-debug') return 'f1rmly-dbg-2024';
                    return null;
                }),
            },
        };

        // Local env without Honeycomb keys
        const env = {
            FIRMLY_ENV: 'local',
        };
        await wrappedService.fetch(request, env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).toHaveBeenCalled();
        expect(wrappedFetch.fetch).toHaveBeenCalledTimes(1);
    });

    it('Should not wrap the request entry point in local env without debug header', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        // Request without debug header
        const request = {
            headers: {
                get: vi.fn().mockReturnValue(null),
            },
        };

        // Local env without Honeycomb keys
        const env = {
            FIRMLY_ENV: 'local',
        };
        await wrappedService.fetch(request, env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
    });

    it('Should not wrap the request entry point in prod env with debug header', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        // Request with debug header
        const request = {
            headers: {
                get: vi.fn().mockImplementation((name) => {
                    if (name === 'x-firmly-debug') return 'f1rmly-dbg-2024';
                    return null;
                }),
            },
        };

        // Prod env - debug header should be ignored
        const env = {
            FIRMLY_ENV: 'prod',
        };
        await wrappedService.fetch(request, env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
    });

    it('Should wrap the request entry point in dev env with debug header even without Honeycomb keys', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        // Request with debug header
        const request = {
            headers: {
                get: vi.fn().mockImplementation((name) => {
                    if (name === 'x-firmly-debug') return 'f1rmly-dbg-2024';
                    return null;
                }),
            },
        };

        // Dev env without Honeycomb keys (WfP namespace scenario)
        const env = {
            FIRMLY_ENV: 'dev',
        };
        await wrappedService.fetch(request, env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).toHaveBeenCalled();
        expect(wrappedFetch.fetch).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the request when HONEYCOMB_API_KEY is provided by envLoader', async () => {
        const originalService = {
            fetch: vi.fn(),
        };
        const wrappedFetch = {
            fetch: vi.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = await import('../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        workersHoneyCombLoggerMock.cloudflareWorkerWrapper = vi.fn().mockReturnValue(wrappedFetch);

        const routerMock = await import('../../../platforms/cloudflare/router.js');
        routerMock.getSharedEnvVars = vi.fn().mockImplementation(async (env) => {
            env.HONEYCOMB_API_KEY = 'FROM_ENV_LOADER';
            return env;
        });

        const { default: wrapRequest } = await import('../../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
            envLoader: { getEnvVars: vi.fn() },
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(routerMock.getSharedEnvVars).toHaveBeenCalledWith(env);
        expect(wrappedFetch.fetch).toHaveBeenCalled();
        expect(wrappedFetch.fetch).toHaveBeenCalledTimes(1);
    });
});
