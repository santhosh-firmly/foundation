import { jest } from '@jest/globals';

describe('Module Wrapper', () => {
    it('Should wrap a module with fetch function and capture success', async () => {
        const response = new Response();
        const originalModule = {
            fetch: jest.fn().mockResolvedValue(response),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/request-tracer', () => ({
            RequestTracer: class MockRequestTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                }
                executeWaitUntil(...args) {
                    return this.executeWaitUntilMock(...args);
                }
                finish(...args) {
                    return this.finishMock(...args);
                }
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
            fetch: jest.fn().mockImplementation(async () => {
                throw error;
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/request-tracer', () => ({
            RequestTracer: class MockRequestTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                }
                executeWaitUntil(...args) {
                    return this.executeWaitUntilMock(...args);
                }
                finish(...args) {
                    return this.finishMock(...args);
                }
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
            fetch: jest.fn().mockImplementation(async (request, env, ctx) => {
                ctx.waitUntil(prom);
                return response;
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/request-tracer', () => ({
            RequestTracer: class MockRequestTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                    this.addTaskMock = jest.fn();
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
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
            scheduled: jest.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/cron-tracer.js', () => ({
            CronTracer: class MockCronTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                }
                executeWaitUntil(...args) {
                    return this.executeWaitUntilMock(...args);
                }
                finish(...args) {
                    return this.finishMock(...args);
                }
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
            scheduled: jest.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/cron-tracer.js', () => ({
            CronTracer: class MockCronTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                }
                executeWaitUntil(...args) {
                    return this.executeWaitUntilMock(...args);
                }
                finish(...args) {
                    return this.finishMock(...args);
                }
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
            scheduled: jest.fn(),
        };

        const env = {};

        const ctx = {
            waitUntil: jest.fn(),
        };

        const tracers = [];
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/cron-tracer.js', () => ({
            CronTracer: class MockCronTracer {
                constructor() {
                    tracers.push(this);
                    this.executeWaitUntilMock = jest.fn();
                    this.finishMock = jest.fn();
                }
                executeWaitUntil(...args) {
                    return this.executeWaitUntilMock(...args);
                }
                finish(...args) {
                    return this.finishMock(...args);
                }
            },
        }));

        const { cloudflareWorkerWrapper } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
});

describe('Env Wrapper', () => {
    it('Should detect a KV env var', async () => {
        class KvNamespace {}

        const KV_NAMESPACE = new KvNamespace();

        const tracer = {};
        const wrapKVMock = jest.fn().mockReturnValue('mocked');
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/wrappers/kv-wrapper', () => ({
            wrapKV: wrapKVMock,
        }));
        const { wrapEnv } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            KV_NAMESPACE,
        });

        expect(wrapKVMock).toHaveBeenCalledTimes(1);
        expect(wrapKVMock).toHaveBeenCalledWith(tracer, 'KV_NAMESPACE', KV_NAMESPACE);
        expect(wrappedEnv['KV_NAMESPACE']).toBe('mocked');
    });

    it('Should detect a Durable Objects env var', async () => {
        class DurableObjectNamespace {}

        const DO_NAMESPACE = new DurableObjectNamespace();

        const tracer = {};
        const wrapDurableObjectMock = jest.fn().mockReturnValue('mocked');
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper', () => ({
            wrapDurableObject: wrapDurableObjectMock,
        }));
        const { wrapEnv } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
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
        const fetcherMock = jest.fn().mockReturnValue('mocked');
        jest.unstable_mockModule('../../../../server/metrics/honeycomb/wrappers/fetcher-wrapper', () => ({
            wrapFetcher: fetcherMock,
        }));
        const { wrapEnv } = await import('../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedEnv = wrapEnv(tracer, {
            SERVICE_BINDING_NAMESPACE,
        });

        expect(fetcherMock).toHaveBeenCalledTimes(1);
        expect(fetcherMock).toHaveBeenCalledWith(
            tracer,
            'SERVICE_BINDING_NAMESPACE',
            SERVICE_BINDING_NAMESPACE,
            'Service/Certificate Binding',
        );
        expect(wrappedEnv['SERVICE_BINDING_NAMESPACE']).toBe('mocked');
    });
});
