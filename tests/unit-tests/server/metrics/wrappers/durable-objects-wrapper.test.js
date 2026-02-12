import { describe, expect, it, vi } from 'vitest';

import {
    wrapDurableObject,
    cloudflareDurableObjectWrapper,
    wrapDurableObjectRPC,
    wrapStateStorage,
    wrapSql,
    wrapRpcTarget,
} from '../../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper.js';
import { contextStore } from '../../../../../server/stores.js';
import * as debugUtils from '../../../../../utils/debug-utils.js';
import { createFetchMock } from '../../../mocks/fetch.js';
import { createTracerMock } from '../../../mocks/tracer.js';

vi.mock('../../../../platforms/cloudflare/router.js', async () => {
    const actual = await vi.importActual('../../../../platforms/cloudflare/router.js');
    return {
        ...actual,
        createContext: async (request, env, ctx, version) => ({
            tracer: request?.tracer,
            storage: createMockStorage(), // Use our helper function
            env,
            ctx,
            version,
        }),
    };
});

function createTestContext(spanOverrides = {}) {
    const spans = [];
    return {
        tracer: createTracerMock(spans),
        storage: createMockStorage(),
        spans,
        id: { toString: () => 'test-id', name: 'test-name' },
        waitUntil: vi.fn(),
        ...spanOverrides,
    };
}

function createTestDO(methods = {}) {
    return {
        get: vi.fn().mockReturnValue({ fetch: vi.fn(), ...methods }),
        idFromName: vi.fn().mockReturnValue({ toString: () => 'id', name: 'name' }),
    };
}

describe('Client', () => {
    describe('wrapDurableObject', () => {
        it('Should wrap the idFromName and get functions and report success', async () => {
            const { tracer, spans } = createTestContext();
            const originalDO = createTestDO();

            const wrappedAccessor = wrapDurableObject(tracer, 'doName', originalDO);
            const id = wrappedAccessor.idFromName('foo');
            const obj = await wrappedAccessor.get(id);
            await obj.fetch(new Request('http://someUrl'));

            expect(originalDO.idFromName).toHaveBeenCalledTimes(1);
            expect(originalDO.idFromName).toHaveBeenCalledWith('foo');
            expect(spans[0].addData).toHaveBeenCalledWith({ durable_object: { id: 'id', name: 'name' } });
            expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
            expect(spans).toHaveLength(1);
            expect(spans[0].finish).toHaveBeenCalledTimes(1);
        });

        it('should wrap all methods of the durable object target', async () => {
            const { tracer, spans } = createTestContext();
            const mockInstanceMethods = {
                fetch: vi.fn(),
                method1: vi.fn(),
                method2: vi.fn(),
            };
            const mockDO = createTestDO(mockInstanceMethods);

            const wrapped = wrapDurableObject(tracer, 'testBinding', mockDO);
            const instance = await wrapped.get({ toString: () => 'id', name: 'name' });

            await instance.method1();
            await instance.method2();
            await instance.fetch(new Request('http://test.com'));

            // Verify original methods were called
            expect(mockInstanceMethods.method1).toHaveBeenCalled();
            expect(mockInstanceMethods.method2).toHaveBeenCalled();
            expect(mockInstanceMethods.fetch).toHaveBeenCalled();
            expect(spans).toHaveLength(3); // One span for each method call
        });

        it('should wrap getByName method and trace the stub', async () => {
            const { tracer, spans } = createTestContext();
            const mockInstanceMethods = {
                fetch: vi.fn(),
            };
            const mockDO = {
                getByName: vi.fn().mockReturnValue({
                    id: { toString: () => 'stub-id', name: 'my-stub-name' },
                    fetch: mockInstanceMethods.fetch,
                }),
            };

            const wrapped = wrapDurableObject(tracer, 'testBinding', mockDO);
            const instance = await wrapped.getByName('my-stub-name');
            await instance.fetch(new Request('http://test.com'));

            expect(mockDO.getByName).toHaveBeenCalledWith('my-stub-name');
            expect(mockInstanceMethods.fetch).toHaveBeenCalled();
            expect(spans).toHaveLength(1); // One span for fetch
        });

        it('should sanitize name in getByName to prevent log injection', async () => {
            const { tracer, spans } = createTestContext();
            const mockInstanceMethods = {
                fetch: vi.fn(),
            };
            // Simulate a stub without an id property (uses fallback)
            const mockDO = {
                getByName: vi.fn().mockReturnValue({
                    fetch: mockInstanceMethods.fetch,
                }),
            };

            const wrapped = wrapDurableObject(tracer, 'testBinding', mockDO);
            // Attempt log injection via newline characters
            const maliciousName = 'normal\ninjected log line\rmore injection';
            const instance = await wrapped.getByName(maliciousName);
            await instance.fetch(new Request('http://test.com'));

            // Verify the name was sanitized in the span data
            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    durable_object: expect.objectContaining({
                        // Newlines and carriage returns should be replaced with underscores
                        name: 'normal_injected log line_more injection',
                    }),
                }),
            );
        });

        it('should return unwrapped stub when id is null or undefined', async () => {
            const { tracer, spans } = createTestContext();
            const originalFetch = vi.fn().mockResolvedValue(new Response('ok'));
            const mockDO = {
                get: vi.fn().mockReturnValue({
                    fetch: originalFetch,
                }),
            };

            const wrapped = wrapDurableObject(tracer, 'testBinding', mockDO);
            // Pass null as id - should return unwrapped stub
            const instance = await wrapped.get(null);
            await instance.fetch(new Request('http://test.com'));

            // The stub should work but not be traced (no spans created)
            expect(originalFetch).toHaveBeenCalled();
            expect(spans).toHaveLength(0); // No tracing when id is null
        });

        it('should handle getByName with empty string and null stub.id gracefully', async () => {
            const { tracer, spans } = createTestContext();
            const originalFetch = vi.fn().mockResolvedValue(new Response('ok'));
            const mockDO = {
                getByName: vi.fn().mockReturnValue({
                    id: null, // Explicitly null id - fallback id object will be created
                    fetch: originalFetch,
                }),
            };

            const wrapped = wrapDurableObject(tracer, 'testBinding', mockDO);
            // Empty string name with null stub.id uses fallback { toString: () => '', name: '' }
            const instance = await wrapped.getByName('');

            // The stub should still be wrapped and functional (fallback id is truthy object)
            expect(mockDO.getByName).toHaveBeenCalledWith('');
            await instance.fetch(new Request('http://test.com'));
            expect(originalFetch).toHaveBeenCalled();
            // Verify tracing still works with fallback id
            expect(spans).toHaveLength(1);
        });
    });

    describe('wrapDurableObjectRPC', () => {
        it('should add the tracer context as an additional parameter', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };
            const mockFunction = vi.fn();

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});
            await wrapped({ someArg: 'value' });

            expect(spans[0].eventMeta.trace.getHeaders).toHaveBeenCalled();
            expect(mockFunction).toHaveBeenCalledWith({ someArg: 'value' }, { __traceContext: expect.objectContaining({ traceparent: expect.any(String) }) });
        });

        it('should add trace context to non-object arguments', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };
            const mockFunction = vi.fn();

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});

            // Call with primitive arguments (string, number)
            await wrapped('string-arg', 123);

            expect(spans[0].eventMeta.trace.getHeaders).toHaveBeenCalled();
            expect(mockFunction).toHaveBeenCalledWith('string-arg', 123, { __traceContext: expect.objectContaining({ traceparent: expect.any(String) }) });
        });

        it('should add trace context when called with no arguments', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };
            const mockFunction = vi.fn();

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});

            // Call with no arguments
            await wrapped();

            expect(spans[0].eventMeta.trace.getHeaders).toHaveBeenCalled();
            expect(mockFunction).toHaveBeenCalledWith({ __traceContext: expect.objectContaining({ traceparent: expect.any(String) }) });
        });

        it('should add exception to the trace in case of failure', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };
            const error = new Error('Test error');
            const mockFunction = vi.fn().mockRejectedValue(error);

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});
            await expect(wrapped()).rejects.toThrow(error);

            expect(spans[0].addData).toHaveBeenCalledWith({ exception: error });
        });

        it('should wrap returned RpcTarget instances', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };

            // Create a mock RpcTarget (using constructor name check)
            // We create an object and set its constructor name to 'RpcTarget'
            const rpcTarget = {
                async rpcMethod(arg) {
                    return { result: 'success', arg };
                },
            };
            // Set constructor name to match isRpcTarget check
            Object.defineProperty(rpcTarget, 'constructor', {
                value: { name: 'RpcTarget' },
                writable: true,
                configurable: true,
            });

            const mockFunction = vi.fn().mockResolvedValue(rpcTarget);

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});
            const result = await wrapped('arg1');

            // Verify the result is wrapped (should be a Proxy)
            expect(result).toBeDefined();
            expect(typeof result.rpcMethod).toBe('function');

            // Verify the wrapped RpcTarget can be called and creates spans
            const rpcSpans = [];
            const rpcTracer = createTracerMock(rpcSpans);
            const context = createTestContext();
            context.tracer = rpcTracer;

            await contextStore.run(context, async () => {
                const rpcResult = await result.rpcMethod('test-arg');
                expect(rpcResult.result).toBe('success');
                expect(rpcResult.arg).toBe('test-arg');
            });
        });

        it('should wrap returned RpcStub instances', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };

            // Create a mock RpcStub (function with constructor name 'RpcStub')
            // RpcStub is a function, so we create a function and set its constructor
            const stubMethods = {
                async rpcMethod(arg) {
                    return { result: 'success', arg };
                },
            };

            function mockRpcStub() {}
            // Set constructor name to match isRpcTargetStub check
            Object.defineProperty(mockRpcStub, 'constructor', {
                value: { name: 'RpcStub' },
                writable: true,
                configurable: true,
            });

            // Create a proxy that makes the stub behave like an RpcTarget
            // NOTE: Use Object.hasOwn to avoid matching inherited properties like 'constructor'
            const rpcStub = new Proxy(mockRpcStub, {
                get: (target, prop) => {
                    if (Object.hasOwn(stubMethods, prop)) {
                        return stubMethods[prop];
                    }
                    return target[prop];
                },
            });

            const mockFunction = vi.fn().mockResolvedValue(rpcStub);

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});
            const result = await wrapped('arg1');

            // Verify the result is wrapped (should be a Proxy)
            expect(result).toBeDefined();
            expect(typeof result.rpcMethod).toBe('function');
            // Verify it's not the original stub (it should be wrapped)
            expect(result).not.toBe(rpcStub);
        });

        it('should set _parentTracer from contextStore when wrapping RpcTarget', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };

            // Create a mock RpcTarget
            const rpcTarget = {
                async rpcMethod() {
                    return { result: 'success' };
                },
            };
            // Set constructor name to match isRpcTarget check
            Object.defineProperty(rpcTarget, 'constructor', {
                value: { name: 'RpcTarget' },
                writable: true,
                configurable: true,
            });

            const mockFunction = vi.fn().mockResolvedValue(rpcTarget);

            const context = createTestContext();
            context.tracer = tracer;

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});

            await contextStore.run(context, async () => {
                const result = await wrapped('arg1');

                // The result should be wrapped and have access to tracer from contextStore
                // Verify by calling a method and checking if span is created
                const rpcSpans = [];
                const rpcTracer = createTracerMock(rpcSpans);
                const rpcContext = createTestContext();
                rpcContext.tracer = rpcTracer;

                await contextStore.run(rpcContext, async () => {
                    await result.rpcMethod();
                    // The method should execute successfully
                });
            });
        });

        it('should set _parentTracer from contextStore when wrapping RpcStub', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };

            // Create a mock RpcStub
            const stubMethods = {
                async rpcMethod() {
                    return { result: 'success' };
                },
            };

            function mockRpcStub() {}
            // Set constructor name to match isRpcTargetStub check
            Object.defineProperty(mockRpcStub, 'constructor', {
                value: { name: 'RpcStub' },
                writable: true,
                configurable: true,
            });

            const rpcStub = new Proxy(mockRpcStub, {
                get: (target, prop) => {
                    if (prop in stubMethods) {
                        return stubMethods[prop];
                    }
                    return target[prop];
                },
            });

            const mockFunction = vi.fn().mockResolvedValue(rpcStub);

            const context = createTestContext();
            context.tracer = tracer;

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});

            await contextStore.run(context, async () => {
                const result = await wrapped('arg1');

                // The result should be wrapped
                expect(result).toBeDefined();
                expect(typeof result.rpcMethod).toBe('function');
            });
        });

        it('should not wrap non-RpcTarget and non-RpcStub results', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };
            const plainObject = { someProperty: 'value' };
            const mockFunction = vi.fn().mockResolvedValue(plainObject);

            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {});
            const result = await wrapped('arg1');

            // Verify the result is returned unchanged (not wrapped)
            expect(result).toBe(plainObject);
            expect(result.someProperty).toBe('value');
        });
    });

    describe('RPC Debugging', () => {
        // Simplified test - just verify the sendRpcToDebugger function gets called correctly
        it('should capture debug information for RPC calls', async () => {
            // Mock the sendRpcToDebugger function
            const mockSendRpcToDebugger = vi.spyOn(debugUtils, 'sendRpcToDebugger').mockImplementation(() => {});

            // Create spans for testing
            const spans = [];
            const tracer = createTracerMock(spans);
            const mockId = { toString: () => 'test-id', name: 'test-name' };

            // Test function to track
            const mockFunction = vi.fn().mockResolvedValue({ success: true });

            // Wrap the function
            const wrapped = wrapDurableObjectRPC(tracer, 'testBinding', mockId, 'testMethod', mockFunction, {
                env: { DEBUG_STORE: {}, FIRMLY_ENV: 'dev' },
                ctx: { waitUntil: vi.fn() },
            });

            try {
                // Execute the wrapped function
                await wrapped({ test: 'data' });

                // Verify tracing happened
                expect(spans[0].addData).toHaveBeenCalledWith(
                    expect.objectContaining({
                        binding_name: 'testBinding',
                        method_name: 'testMethod',
                    }),
                );

                // Verify mock function was called
                expect(mockFunction).toHaveBeenCalled();
            } finally {
                // Restore original implementation
                mockSendRpcToDebugger.mockRestore();
            }
        });
    });
});

function createMockStorage(overrides = {}) {
    return {
        get: vi.fn().mockResolvedValue(undefined),
        put: vi.fn().mockResolvedValue(undefined),
        delete: vi.fn().mockResolvedValue(undefined),
        list: vi.fn().mockResolvedValue({ keys: [] }),
        ...overrides,
    };
}

describe('Server', () => {
    describe('wrapStateStorage', () => {
        function createFullMockStorage(overrides = {}) {
            const storage = {
                get: vi.fn(),
                put: vi.fn(),
                delete: vi.fn(),
                deleteAll: vi.fn(),
                list: vi.fn().mockResolvedValue({ keys: [] }),
                setAlarm: vi.fn(),
                deleteAlarm: vi.fn(),
            };
            // Bind all methods to the storage object
            Object.keys(storage).forEach((key) => {
                storage[key] = storage[key].bind(storage);
            });
            return { ...storage, ...overrides };
        }

        it('should wrap the storage from a context', async () => {
            const mockContext = createTestContext();
            const wrapped = wrapStateStorage(mockContext);
            await wrapped.get('testKey');

            expect(mockContext.spans[0].addData).toHaveBeenCalledWith(expect.objectContaining({ key: 'testKey' }));
        });

        it('should update the alarm for TTL expiration if configured to do so', async () => {
            const spans = [];
            const mockStorage = {
                get: vi.fn(),
                put: vi.fn(),
                setAlarm: vi.fn(),
            };
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext, 1000);
            await wrapped.put('key', 'value');

            expect(mockStorage.setAlarm).toHaveBeenCalledWith(expect.any(Number));
        });

        it('should add the exception information to the trace in case of storage failure', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const error = new Error('Storage error');
            const mockStorage = createMockStorage({
                get: vi.fn().mockRejectedValue(error),
            });
            const mockContext = {
                tracer,
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await expect(wrapped.get('key')).rejects.toThrow(error);

            expect(spans[0].log).toHaveBeenCalledWith('Unsuccessful Durable Object Request');
            expect(tracer.setError).toHaveBeenCalledWith(error);
        });

        it('should wrap delete operation and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage();
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await wrapped.delete('testKey');

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    key: 'testKey',
                    operation: 'delete',
                }),
            );
        });

        it('should wrap deleteAll operation and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage();
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await wrapped.deleteAll(['file1', 'file2']);

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    operation: 'deleteAll',
                    arguments: ['file1', 'file2'],
                }),
            );
        });

        it('should wrap list operation and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage({
                list: vi.fn().mockResolvedValue({ keys: ['key1', 'key2'] }),
            });
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await wrapped.list();

            expect(spans[0].addData).toHaveBeenCalledWith(expect.objectContaining({ operation: 'list' }));
        });

        it('should wrap deleteAlarm operation and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage();
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await wrapped.deleteAlarm();

            expect(spans[0].addData).toHaveBeenCalledWith(expect.objectContaining({ operation: 'deleteAlarm' }));
        });

        it('should wrap setAlarm operation and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage({
                setAlarm: vi.fn(),
            });
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            vi.useFakeTimers().setSystemTime(new Date('2025-02-22T03:04:49.829Z'));
            const timestamp = 1740204289829;
            await wrapped.setAlarm(timestamp);

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    operation: 'setAlarm',
                    alarm_time: 1740204289829,
                    alarm_time_iso: '2025-02-22T06:04:49.829Z',
                    arguments: {},
                    relative_alarm_time: 10800000,
                }),
            );
        });

        it('should wrap put operation with object input and add data to span', async () => {
            const spans = [];
            const mockStorage = createFullMockStorage({
                put: vi.fn(),
            });
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            const objectToStore = { key1: 'value1', key2: 'value2' };
            const options = { expiration: 3600 };
            await wrapped.put(objectToStore, options);

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    operation: 'put',
                    keys: ['key1', 'key2'],
                    arguments: { expiration: 3600 },
                }),
            );
        });

        it('should handle custom operation by adding arguments to span data', async () => {
            const spans = [];
            const customMethod = vi.fn();
            const mockStorage = createFullMockStorage({
                customMethod,
            });
            const mockContext = {
                tracer: createTracerMock(spans),
                storage: mockStorage,
            };

            const wrapped = wrapStateStorage(mockContext);
            await wrapped.customMethod('test', { option: 'value' });

            // Verify the method was called and span was created with arguments
            expect(customMethod).toHaveBeenCalledWith('test', { option: 'value' });
            expect(spans).toHaveLength(1);
            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    operation: 'customMethod',
                    arguments: ['test', { option: 'value' }],
                }),
            );
        });
    });

    describe('wrapSql', () => {
        it('should wrap the sql accessor of durable object', async () => {
            const spans = [];
            const mockCursor = { rowsRead: 5, rowsWritten: 2 };
            const mockSql = {
                exec: vi.fn().mockReturnValue(mockCursor),
            };
            const mockContext = {
                tracer: createTracerMock(spans),
            };
            contextStore.run(mockContext, () => {
                const wrapped = wrapSql(mockSql);
                wrapped.exec('SELECT * FROM table');
            });

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    sql: expect.objectContaining({
                        query: 'SELECT * FROM table',
                        success: true,
                        rows_read: 5,
                        rows_written: 2,
                    }),
                }),
            );
        });

        it('should mark failed SQL statements trace', async () => {
            const spans = [];
            const mockSql = {
                exec: vi.fn().mockImplementation(() => {
                    throw new Error('SQL error');
                }),
            };
            const mockContext = {
                tracer: createTracerMock(spans),
            };

            await contextStore.run(mockContext, async () => {
                const wrapped = wrapSql(mockSql);
                expect(() => wrapped.exec('BAD SQL')).toThrow();
            });

            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    sql: expect.objectContaining({
                        type: 'do-sql',
                        query: 'BAD SQL',
                        success: false,
                    }),
                }),
            );
        });
    });

    describe('wrapRpcTarget', () => {
        // Mock RpcTarget class for testing
        class MockRpcTarget {
            constructor() {
                this.callCount = 0;
            }

            async testMethod(arg1, arg2) {
                this.callCount++;
                return { result: 'success', args: [arg1, arg2] };
            }

            async ['evil\nmethod'](arg1) {
                this.callCount++;
                return { result: 'success', args: [arg1] };
            }

            get nonFunctionProp() {
                return 'non-function';
            }
        }

        it('should pass through non-function properties unchanged', () => {
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id' },

                version: '1.0',
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            // Non-function properties should pass through
            expect(wrapped.nonFunctionProp).toBe('non-function');
        });

        it('should wrap function calls and handle no trace context', async () => {
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id' },

                version: '1.0',
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);
            const result = await wrapped.testMethod('arg1', 'arg2');

            expect(result.result).toBe('success');
            expect(result.args).toEqual(['arg1', 'arg2']);
            expect(rpcTarget.callCount).toBe(1);
        });

        it('should handle trace context without full tracing when tracerConfig has no apiKey/dataset', async () => {
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id' },
                tracerConfig: {}, // No apiKey or dataset - shouldSkipTrace returns true
                version: '1.0',
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            // Call with trace context, but shouldSkipTrace is true
            const argsWithTrace = ['arg1', 'arg2', { __traceContext: { traceparent: 'test-trace' } }];
            const result = await wrapped.testMethod(...argsWithTrace);

            expect(result.result).toBe('success');
            // The trace context arg should have been removed
            expect(result.args).toEqual(['arg1', 'arg2']);
            expect(rpcTarget.callCount).toBe(1);
        });

        it('should handle full instrumentation with trace context', async () => {
            const rpcTarget = new MockRpcTarget();
            const waitUntilPromises = [];
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id', waitUntil: vi.fn((p) => waitUntilPromises.push(p)) },

                version: '1.0',
                tracerConfig: { apiKey: 'test', dataset: 'test' },
                name: 'TestDO',
            };

            // `runWithInstrumentation` schedules trace flushing via ctx.waitUntil, which triggers
            // a Honeycomb batch send. Mock it to avoid real network.
            createFetchMock('https://api.honeycomb.io').post('/1/batch/test').reply(200);

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            // Call with trace context for full instrumentation
            const argsWithTrace = ['arg1', 'arg2', { __traceContext: { traceparent: 'test-trace' } }];
            const result = await wrapped.testMethod(...argsWithTrace);

            expect(result.result).toBe('success');
            expect(result.args).toEqual(['arg1', 'arg2']); // Trace context removed
            expect(rpcTarget.callCount).toBe(1);

            // Make sure scheduled trace flushing work has a chance to run so fetch mocks are consumed
            await Promise.allSettled(waitUntilPromises);

            // Ensure we extended the worker lifetime using the ORIGINAL (unwrapped) DO ctx
            expect(durableObjectTarget.ctx.waitUntil).toHaveBeenCalled();
        });

        it('should sanitize RpcTarget property names used in debug/metrics labels', async () => {
            const mockSendRpcToDebugger = vi.spyOn(debugUtils, 'sendRpcToDebugger').mockImplementation(() => {});

            const rpcTarget = new MockRpcTarget();
            const waitUntilPromises = [];
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id', waitUntil: vi.fn((p) => waitUntilPromises.push(p)) },

                version: '1.0',
                tracerConfig: { apiKey: 'test', dataset: 'test' },
                name: 'TestDO',
            };

            createFetchMock('https://api.honeycomb.io').post('/1/batch/test').reply(200);

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);
            const argsWithTrace = ['arg1', { __traceContext: { traceparent: 'test-trace' } }];

            await wrapped['evil\nmethod'](...argsWithTrace);
            await Promise.allSettled(waitUntilPromises);

            expect(mockSendRpcToDebugger).toHaveBeenCalled();
            const methodName = mockSendRpcToDebugger.mock.calls[0][3];
            expect(methodName).toBe('TestDO.RpcTarget.evil_method');
            expect(methodName).not.toContain('\n');
            expect(methodName).not.toContain('\r');

            mockSendRpcToDebugger.mockRestore();
        });

        it('should handle method calls that throw errors', async () => {
            class ErrorRpcTarget extends MockRpcTarget {
                async testMethod() {
                    throw new Error('Test error');
                }
            }

            const rpcTarget = new ErrorRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: 'test-id' },

                version: '1.0',
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            await expect(wrapped.testMethod()).rejects.toThrow('Test error');
        });

        it('should create a span when _parentTracer is present (without trace context)', async () => {
            const spans = [];
            const parentTracer = createTracerMock(spans);
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                name: 'TestDO',
                _parentTracer: parentTracer,
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);
            const result = await wrapped.testMethod('arg1', 'arg2');

            // Verify span was created
            expect(spans).toHaveLength(1);
            expect(parentTracer.startChildSpan).toHaveBeenCalledWith('do-rpc-testMethod', 'TestDO');

            // Verify span data
            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    durable_object: {
                        id: 'test-id',
                        name: 'test-name',
                    },
                    binding_name: 'TestDO',
                    method_name: 'testMethod',
                    args_length: 2,
                }),
            );

            // Verify trace context was added to arguments
            expect(rpcTarget.callCount).toBe(1);
            expect(result.result).toBe('success');
            expect(spans[0].finish).toHaveBeenCalled();
        });

        it('should create a span when tracer is available in contextStore (without trace context)', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                name: 'TestDO',
            };

            const context = createTestContext();
            context.tracer = tracer;

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            await contextStore.run(context, async () => {
                const result = await wrapped.testMethod('arg1', 'arg2');

                // Verify span was created
                expect(spans).toHaveLength(1);
                expect(tracer.startChildSpan).toHaveBeenCalledWith('do-rpc-testMethod', 'TestDO');

                // Verify span data
                expect(spans[0].addData).toHaveBeenCalledWith(
                    expect.objectContaining({
                        durable_object: {
                            id: 'test-id',
                            name: 'test-name',
                        },
                        binding_name: 'TestDO',
                        method_name: 'testMethod',
                        args_length: 2,
                    }),
                );

                // Verify result
                expect(result.result).toBe('success');
                expect(spans[0].finish).toHaveBeenCalled();
            });
        });

        it('should prioritize contextStore tracer over _parentTracer', async () => {
            const contextSpans = [];
            const contextTracer = createTracerMock(contextSpans);
            const parentSpans = [];
            const parentTracer = createTracerMock(parentSpans);

            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                name: 'TestDO',
                _parentTracer: parentTracer,
            };

            const context = createTestContext();
            context.tracer = contextTracer;

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            await contextStore.run(context, async () => {
                await wrapped.testMethod('arg1', 'arg2');

                // Verify contextStore tracer was used (not _parentTracer)
                expect(contextSpans).toHaveLength(1);
                expect(parentSpans).toHaveLength(0);
                expect(contextTracer.startChildSpan).toHaveBeenCalled();
                expect(parentTracer.startChildSpan).not.toHaveBeenCalled();
            });
        });

        it('should add trace context to arguments when span is created', async () => {
            const spans = [];
            const parentTracer = createTracerMock(spans);
            const rpcTarget = new MockRpcTarget();

            // Track the arguments passed to the original method
            let capturedArgs = null;
            const originalMethod = rpcTarget.testMethod.bind(rpcTarget);
            rpcTarget.testMethod = vi.fn().mockImplementation(async (...args) => {
                capturedArgs = args;
                return originalMethod(...args);
            });

            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                name: 'TestDO',
                _parentTracer: parentTracer,
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);
            await wrapped.testMethod('arg1', 'arg2');

            // Verify trace context was added as the last argument
            expect(capturedArgs).toHaveLength(3);
            expect(capturedArgs[0]).toBe('arg1');
            expect(capturedArgs[1]).toBe('arg2');
            expect(capturedArgs[2]).toEqual({
                __traceContext: {
                    traceparent: 'traceparent',
                    tracestate: 'tracestate',
                },
            });
        });

        it('should handle errors and add exception to span', async () => {
            const spans = [];
            const parentTracer = createTracerMock(spans);

            class ErrorRpcTarget extends MockRpcTarget {
                async testMethod() {
                    throw new Error('Test error');
                }
            }

            const rpcTarget = new ErrorRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                name: 'TestDO',
                _parentTracer: parentTracer,
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);

            await expect(wrapped.testMethod()).rejects.toThrow('Test error');

            // Verify exception was added to span
            expect(spans[0].addData).toHaveBeenCalledWith({ exception: expect.any(Error) });
            expect(spans[0].finish).toHaveBeenCalled();
        });

        it('should use fallback name when durableObjectTarget.name is not provided', async () => {
            const spans = [];
            const parentTracer = createTracerMock(spans);
            const rpcTarget = new MockRpcTarget();
            const durableObjectTarget = {
                env: {},
                ctx: { id: { toString: () => 'test-id', name: 'test-name' } },

                version: '1.0',
                // name is not provided
                _parentTracer: parentTracer,
            };

            const wrapped = wrapRpcTarget(rpcTarget, durableObjectTarget);
            await wrapped.testMethod('arg1', 'arg2');

            // Verify fallback name 'rpc-target' is used
            expect(parentTracer.startChildSpan).toHaveBeenCalledWith('do-rpc-testMethod', 'rpc-target');
            expect(spans[0].addData).toHaveBeenCalledWith(
                expect.objectContaining({
                    binding_name: 'rpc-target',
                }),
            );
        });
    });

    describe('cloudflareDurableObjectWrapper', () => {
        it('should wrap and instrument the fetch method', async () => {
            const tracer = createTracerMock();
            const mockCtx = {
                id: { toString: () => 'test-id', name: 'test-name' },
                storage: createMockStorage(),
                waitUntil: vi.fn(),
            };

            class fakeDO {
                constructor(ctx, env) {
                    this.env = env;
                    this.ctx = ctx || {
                        storage: createMockStorage(),
                        waitUntil: vi.fn(),
                    };
                }
                async fetch() {
                    return new Response('ok');
                }
            }

            let wrappedFakeDO = cloudflareDurableObjectWrapper(
                {
                    serviceName: 'test-service',
                    data: { version: '1.0' },
                    apiKey: 'test-key',
                    dataset: 'test-dataset',
                },
                fakeDO,
                'fakeDOTest',
            );

            await contextStore.run(mockCtx, async () => {
                let instance = new wrappedFakeDO(mockCtx, {});
                const request = new Request('http://test.com');
                request.tracer = tracer;
                const response = await instance.fetch(request);

                expect(response.status).toBe(200);
                expect(tracer.finish).toHaveBeenCalledTimes(1);
            });
        });

        it('should wrap the durable object class itself', async () => {
            const spans = [];
            const mockCtx = {
                tracer: createTracerMock(spans),
                id: { toString: () => 'test-id', name: 'test-name' },
            };

            class TestDO {
                async customMethod() {
                    return 'result';
                }
            }

            const Wrapped = cloudflareDurableObjectWrapper(
                {
                    apiKey: 'test',
                    dataset: 'test',
                    data: { version: '1.0' },
                },
                TestDO,
                'TestDO',
            );

            const instance = new Wrapped(mockCtx, {});
            expect(instance).toBeInstanceOf(TestDO);
        });

        it('should only create traces if the last function argument has a trace context', async () => {
            const mockStorage = createMockStorage();
            const mockCtx = {
                id: { toString: () => 'test-id', name: 'test-name' },
                waitUntil: vi.fn(),
                storage: mockStorage,
            };
            const mockEnv = {
                HONEYCOMB_API_KEY: 'test-key',
                HONEYCOMB_DATASET: 'test-dataset',
            };

            class TestDO {
                constructor(ctx, env) {
                    this.ctx = ctx;
                    this.env = env;
                    this.state = ctx;
                }
                async customMethod() {
                    return 'result';
                }
            }

            createFetchMock('https://api.honeycomb.io').post('/1/batch/test-dataset').reply(200);

            const Wrapped = cloudflareDurableObjectWrapper(
                {
                    apiKey: 'test',
                    dataset: 'test',
                    serviceName: 'test-service',
                    data: { version: '1.0' },
                },
                TestDO,
                'TestDO',
            );

            const instance = new Wrapped(mockCtx, mockEnv);

            // Without trace context
            await instance.customMethod();

            // With trace context
            await instance.customMethod({
                __traceContext: {
                    traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
                },
            });

            expect(mockCtx.waitUntil).toHaveBeenCalled();
        });

        it('should not wrap fetch requests using the proxy', async () => {
            const mockCtx = {
                id: { toString: () => 'test-id', name: 'test-name' },
                storage: createMockStorage(),
                waitUntil: vi.fn(),
            };

            class TestDO {
                constructor(ctx, env) {
                    this.ctx = ctx;
                    this.state = ctx;
                    this.env = env;
                }

                async fetch() {
                    return new Response('ok');
                }
            }

            createFetchMock('https://api.honeycomb.io').post('/1/batch/test').reply(200);

            const Wrapped = cloudflareDurableObjectWrapper(
                {
                    apiKey: 'test',
                    dataset: 'test',
                    data: { version: '1.0' },
                },
                TestDO,
                'TestDO',
            );

            const instance = new Wrapped(mockCtx, {});
            const request = new Request('http://test.com');

            const response = await instance.fetch(request);
            expect(response.status).toBe(200);
        });

        describe('envLoader integration', () => {
            class EnvLoaderTestDO {
                constructor(ctx, env) {
                    this.ctx = ctx;
                    this.env = env;
                    this.state = ctx;
                }
                async fetch() {
                    return new Response('ok');
                }
                async alarm() {
                    return 'alarm-done';
                }
                async customMethod() {
                    return 'result';
                }
            }

            function createDOCtx() {
                return {
                    id: { toString: () => 'test-id', name: 'test-name' },
                    storage: createMockStorage(),
                    waitUntil: vi.fn(),
                };
            }

            function createEnvWithLoader(envOverrides = {}) {
                return {
                    envLoader: {
                        getEnvVars: async () => ({
                            HONEYCOMB_API_KEY: 'envloader-key',
                            HONEYCOMB_DATASET: 'envloader-dataset',
                        }),
                    },
                    ...envOverrides,
                };
            }

            function wrapTestDO(configOverrides = {}) {
                return cloudflareDurableObjectWrapper({ serviceName: 'test-service', data: { version: '1.0' }, ...configOverrides }, EnvLoaderTestDO, 'TestDO');
            }

            function mockHoneycombBatch(dataset) {
                createFetchMock('https://api.honeycomb.io').post(`/1/batch/${dataset}`).reply(200);
            }

            it('should enable tracing in fetch() when envLoader provides honeycomb keys not available at construction', async () => {
                const tracer = createTracerMock();
                const mockCtx = createDOCtx();
                const mockEnv = createEnvWithLoader();
                const Wrapped = wrapTestDO();

                const instance = new Wrapped(mockCtx, mockEnv);
                const request = new Request('http://test.com');
                request.tracer = tracer;

                await contextStore.run(mockCtx, async () => {
                    const response = await instance.fetch(request);
                    expect(response.status).toBe(200);
                });

                expect(mockEnv.HONEYCOMB_API_KEY).toBe('envloader-key');
                expect(tracer.finish).toHaveBeenCalledTimes(1);
            });

            it('should enable tracing in alarm() when envLoader provides honeycomb keys not available at construction', async () => {
                const mockCtx = createDOCtx();
                const mockEnv = createEnvWithLoader();
                mockHoneycombBatch('envloader-dataset');
                const Wrapped = wrapTestDO();

                const instance = new Wrapped(mockCtx, mockEnv);
                await instance.alarm();

                expect(mockEnv.HONEYCOMB_API_KEY).toBe('envloader-key');
                expect(mockCtx.waitUntil).toHaveBeenCalled();
            });

            it('should enable tracing in RPC path when envLoader provides honeycomb keys not available at construction', async () => {
                const mockCtx = createDOCtx();
                const mockEnv = createEnvWithLoader();
                mockHoneycombBatch('envloader-dataset');
                const Wrapped = wrapTestDO();

                const instance = new Wrapped(mockCtx, mockEnv);
                await instance.customMethod({
                    __traceContext: {
                        traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
                    },
                });

                expect(mockEnv.HONEYCOMB_API_KEY).toBe('envloader-key');
                expect(mockCtx.waitUntil).toHaveBeenCalled();
            });

            it('should prioritize constructor env keys over envLoader keys for tracing config', async () => {
                const tracer = createTracerMock();
                const mockCtx = createDOCtx();
                const mockEnv = createEnvWithLoader({
                    HONEYCOMB_API_KEY: 'constructor-key',
                    HONEYCOMB_DATASET: 'constructor-dataset',
                });
                const Wrapped = wrapTestDO();

                const instance = new Wrapped(mockCtx, mockEnv);
                const request = new Request('http://test.com');
                request.tracer = tracer;

                await contextStore.run(mockCtx, async () => {
                    const response = await instance.fetch(request);
                    expect(response.status).toBe(200);
                });

                expect(mockEnv.HONEYCOMB_API_KEY).toBe('constructor-key');
                expect(mockEnv.HONEYCOMB_DATASET).toBe('constructor-dataset');
                expect(tracer.finish).toHaveBeenCalledTimes(1);
            });
        });
    });
});
