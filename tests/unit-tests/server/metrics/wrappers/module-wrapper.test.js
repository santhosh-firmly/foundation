import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../../server/metrics/honeycomb/request-tracer', async (importOriginal) => ({ ...(await importOriginal()) }));
vi.mock('../../../../../server/metrics/honeycomb/cron-tracer', async (importOriginal) => ({ ...(await importOriginal()) }));
vi.mock('../../../../../server/metrics/honeycomb/wrappers/kv-wrapper', async (importOriginal) => ({ ...(await importOriginal()) }));
vi.mock('../../../../../server/metrics/honeycomb/wrappers/fetcher-wrapper', async (importOriginal) => ({ ...(await importOriginal()) }));
vi.mock('../../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper', async (importOriginal) => ({
    ...(await importOriginal()),
}));
vi.mock('../../../../../server/metrics/honeycomb/wrappers/r2-wrapper', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Module Wrapper', () => {
    it('Should wrap a module with fetch function and capture success', async () => {
        const response = new Response();
        const originalModule = {
            fetch: vi.fn().mockResolvedValue(response),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);
        const result = await wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx);

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].executeWaitUntilMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledWith(response);
    });

    it('Should wrap a module with fetch function and capture failure', async () => {
        const error = new Error('Error for testing');
        const originalModule = {
            fetch: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);
        await expect(wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx)).rejects.toThrowError('Error for testing');

        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].executeWaitUntilMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledWith(undefined, error);
    });

    it('Should wrap a module with fetch function and capture success', async () => {
        const response = new Response();
        const prom = Promise.resolve('finalPromise');
        const originalModule = {
            fetch: vi.fn().mockImplementation(async (request, env, ctx) => {
                ctx.waitUntil(prom);
                return response;
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
                this.addTaskMock = vi.fn();
            }

            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            addTask(...args) {
                return this.addTaskMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);
        const result = await wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx);

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].executeWaitUntilMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledWith(response);
        expect(tracers[0].addTaskMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].addTaskMock).toHaveBeenCalledWith(prom);
    });

    it('Should wrap a module with scheduled function', async () => {
        const originalModule = {
            scheduled: vi.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const cronTracerMock = await import('../../../../../server/metrics/honeycomb/cron-tracer.js');
        cronTracerMock.CronTracer = class MockCronTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({ apiKey: 'apiKey', dataset: 'dataset' }, originalModule);
        const event = {
            cron: 'cron',
            type: 'scheduled',
            scheduledTime: 1690610162036,
        };
        await wrappedAccessor.scheduled(event, env, ctx);

        expect(originalModule.scheduled).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].executeWaitUntilMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledWith(undefined);
    });

    it('Should skip tracing if API key is not provided', async () => {
        const originalModule = {
            scheduled: vi.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const cronTracerMock = await import('../../../../../server/metrics/honeycomb/cron-tracer.js');
        cronTracerMock.CronTracer = class MockCronTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({ dataset: 'dataset' }, originalModule);
        const event = {
            cron: 'cron',
            type: 'scheduled',
            scheduledTime: 1690610162036,
        };
        await wrappedAccessor.scheduled(event, env, ctx);

        expect(originalModule.scheduled).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(0);
    });

    it('Should skip tracing if dataset is not provided', async () => {
        const originalModule = {
            scheduled: vi.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const cronTracerMock = await import('../../../../../server/metrics/honeycomb/cron-tracer.js');
        cronTracerMock.CronTracer = class MockCronTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({ apiKey: 'apiKey' }, originalModule);
        const event = {
            cron: 'cron',
            type: 'scheduled',
            scheduledTime: 1690610162036,
        };
        await wrappedAccessor.scheduled(event, env, ctx);

        expect(originalModule.scheduled).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(0);
    });

    it('Should create tracer with disable() in local debug mode without Honeycomb keys', async () => {
        const response = new Response();
        const originalModule = {
            fetch: vi.fn().mockResolvedValue(response),
        };

        // Local env without Honeycomb keys
        const env = {
            FIRMLY_ENV: 'local',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
                this.disableMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
            disable(...args) {
                return this.disableMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);

        // Request with debug header
        const request = new Request('http://someUrl', {
            headers: {
                'x-firmly-debug': 'f1rmly-dbg-2024',
            },
        });
        const result = await wrappedAccessor.fetch(request, env, ctx);

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].disableMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
    });

    it('Should create tracer with disable() in dev env with debug header without Honeycomb keys', async () => {
        const response = new Response();
        const originalModule = {
            fetch: vi.fn().mockResolvedValue(response),
        };

        // Dev env without Honeycomb keys (WfP namespace scenario)
        const env = {
            FIRMLY_ENV: 'dev',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
                this.disableMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
            disable(...args) {
                return this.disableMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);

        // Request with debug header
        const request = new Request('http://someUrl', {
            headers: {
                'x-firmly-debug': 'f1rmly-dbg-2024',
            },
        });
        const result = await wrappedAccessor.fetch(request, env, ctx);

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].disableMock).toHaveBeenCalledTimes(1);
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
    });

    it('Should not call disable() when Honeycomb keys are present', async () => {
        const response = new Response();
        const originalModule = {
            fetch: vi.fn().mockResolvedValue(response),
        };

        // Local env WITH Honeycomb keys
        const env = {
            FIRMLY_ENV: 'local',
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
                this.disableMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
            disable(...args) {
                return this.disableMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);

        // Request with debug header
        const request = new Request('http://someUrl', {
            headers: {
                'x-firmly-debug': 'f1rmly-dbg-2024',
            },
        });
        const result = await wrappedAccessor.fetch(request, env, ctx);

        expect(result).toEqual(response);
        expect(tracers).toHaveLength(1);
        // When Honeycomb keys are present, disable should NOT be called
        expect(tracers[0].disableMock).not.toHaveBeenCalled();
        expect(tracers[0].finishMock).toHaveBeenCalledTimes(1);
    });

    it('Should not create tracer in local debug mode without correct debug header value', async () => {
        const response = new Response();
        const originalModule = {
            fetch: vi.fn().mockResolvedValue(response),
        };

        // Local env without Honeycomb keys
        const env = {
            FIRMLY_ENV: 'local',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer.js');
        requestTracerMock.RequestTracer = class MockRequestTracer {
            constructor() {
                tracers.push(this);
                this.executeWaitUntilMock = vi.fn();
                this.finishMock = vi.fn();
                this.disableMock = vi.fn();
            }
            executeWaitUntil(...args) {
                return this.executeWaitUntilMock(...args);
            }
            finish(...args) {
                return this.finishMock(...args);
            }
            disable(...args) {
                return this.disableMock(...args);
            }
        };

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({}, originalModule);

        // Request with incorrect debug header value
        const request = new Request('http://someUrl', {
            headers: {
                'x-firmly-debug': 'wrong-value',
            },
        });
        const result = await wrappedAccessor.fetch(request, env, ctx);

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        // No tracer should be created without correct header value
        expect(tracers).toHaveLength(0);
    });
});

describe('Env Wrapper', () => {
    it('Should detect a KV env var', async () => {
        class KvNamespace {}

        const KV_NAMESPACE = new KvNamespace();

        const tracer = {};
        const kvWrapperMock = await import('../../../../../server/metrics/honeycomb/wrappers/kv-wrapper.js');
        kvWrapperMock.wrapKV = vi.fn().mockReturnValue('mocked');

        const { wrapEnv } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            KV_NAMESPACE,
        });

        expect(kvWrapperMock.wrapKV).toHaveBeenCalledTimes(1);
        expect(kvWrapperMock.wrapKV).toHaveBeenCalledWith(tracer, 'KV_NAMESPACE', KV_NAMESPACE);
        expect(wrappedEnv['KV_NAMESPACE']).toBe('mocked');
    });

    it('Should detect a Durable Objects env var', async () => {
        class DurableObjectNamespace {}

        const DO_NAMESPACE = new DurableObjectNamespace();

        const tracer = {};
        const wrapDurableObjectMock = vi.fn().mockReturnValue('mocked');

        const durableObjectsWrapperMock = await import('../../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper.js');
        durableObjectsWrapperMock.wrapDurableObject = wrapDurableObjectMock;

        const { wrapEnv } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            DO_NAMESPACE,
        });

        expect(wrapDurableObjectMock).toHaveBeenCalledTimes(1);
        expect(wrapDurableObjectMock).toHaveBeenCalledWith(tracer, 'DO_NAMESPACE', DO_NAMESPACE);
        expect(wrappedEnv['DO_NAMESPACE']).toBe('mocked');
    });

    it('Should detect a Fetcher env var', async () => {
        class Fetcher {}

        const SERVICE_BINDING_NAMESPACE = new Fetcher();

        const tracer = {};
        const fetcherMock = vi.fn().mockReturnValue('mocked');
        const fetcherWrapperMock = await import('../../../../../server/metrics/honeycomb/wrappers/fetcher-wrapper.js');
        fetcherWrapperMock.wrapFetcher = fetcherMock;
        const { wrapEnv } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            SERVICE_BINDING_NAMESPACE,
        });

        expect(fetcherMock).toHaveBeenCalledTimes(1);
        expect(fetcherMock).toHaveBeenCalledWith(tracer, 'SERVICE_BINDING_NAMESPACE', SERVICE_BINDING_NAMESPACE, 'Service/Certificate Binding');
        expect(wrappedEnv['SERVICE_BINDING_NAMESPACE']).toBe('mocked');
    });

    it('Should detect an R2 env var', async () => {
        class R2Bucket {}

        const R2_NAMESPACE = new R2Bucket();

        const tracer = {};
        const r2WrapperMock = await import('../../../../../server/metrics/honeycomb/wrappers/r2-wrapper.js');
        r2WrapperMock.wrapR2 = vi.fn().mockReturnValue('mocked');

        const { wrapEnv } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            R2_NAMESPACE,
        });

        expect(r2WrapperMock.wrapR2).toHaveBeenCalledTimes(1);
        expect(r2WrapperMock.wrapR2).toHaveBeenCalledWith(tracer, 'R2_NAMESPACE', R2_NAMESPACE);
        expect(wrappedEnv['R2_NAMESPACE']).toBe('mocked');
    });
});
