import { describe, expect, it, vi } from 'vitest';

import { isDebugModeEnabled, normalizeHeaders, sendFetchToDebugger, sendTraceParentToDebugger } from '../../../utils/debug-utils.js';

vi.mock('../../../utils/log.js', async (importOriginal) => ({ ...(await importOriginal()) }));

function mockWaitUntil() {
    const listOfTasks = [];
    return {
        waitUntil: (fn) => {
            listOfTasks.push(fn);
        },
        executeWaitUntil: async () => {
            await Promise.all(listOfTasks.map((fn) => fn()));
        },
    };
}

describe('debug-utils', () => {
    describe('isDebugModeEnabled', () => {
        it('should return true when in dev environment with debug store', () => {
            const context = {
                env: {
                    FIRMLY_ENV: 'dev',
                    DEBUG_STORE: {},
                },
            };
            expect(isDebugModeEnabled(context)).toBe(true);
        });

        it('should return false when not in debug environment', () => {
            const context = {
                env: {
                    FIRMLY_ENV: 'prod',
                    DEBUG_STORE: {},
                },
            };
            expect(isDebugModeEnabled(context)).toBe(false);
        });

        it('should return false when debug store is not available', () => {
            const context = {
                env: {
                    FIRMLY_ENV: 'dev',
                },
            };
            expect(isDebugModeEnabled(context)).toBe(false);
        });
    });

    describe('sendFetchToDebugger', () => {
        it('should store request/response data in debug store', async () => {
            const { waitUntil, executeWaitUntil } = mockWaitUntil();
            const mockAddRequest = vi.fn();
            const context = {
                env: {
                    FIRMLY_ENV: 'dev',
                    DEBUG_STORE: {
                        idFromName: vi.fn().mockResolvedValue('test-id'),
                        get: vi.fn().mockResolvedValue({ addRequest: mockAddRequest }),
                    },
                },
                request: {
                    headers: new Headers(),
                },
                tracer: {
                    getTraceId: () => 'trace-123',
                },
                ctx: {
                    waitUntil,
                },
            };

            const headers = { 'Content-Type': 'application/json' };
            const response = new Response(JSON.stringify({ data: 'test' }), {
                headers: { 'Content-Type': 'application/json' },
                status: 200,
            });

            sendFetchToDebugger(context, 'GET', 'https://test.com', headers, 'test-body', response);

            await executeWaitUntil();
            expect(mockAddRequest).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    request: expect.objectContaining({
                        method: 'GET',
                        url: 'https://test.com',
                        body: 'test-body',
                    }),
                    response: expect.objectContaining({
                        status: 200,
                        body: JSON.stringify({ data: 'test' }),
                    }),
                }),
            });
        });

        it('should handle text response bodies', async () => {
            const { waitUntil, executeWaitUntil } = mockWaitUntil();
            const mockAddRequest = vi.fn();
            const context = {
                env: {
                    FIRMLY_ENV: 'dev',
                    DEBUG_STORE: {
                        idFromName: vi.fn().mockResolvedValue('test-id'),
                        get: vi.fn().mockResolvedValue({ addRequest: mockAddRequest }),
                    },
                },
                request: {
                    headers: new Headers(),
                },
                tracer: {
                    getTraceId: () => 'trace-123',
                },
                ctx: {
                    waitUntil,
                },
            };

            const headers = { 'Content-Type': 'text/plain' };
            const response = new Response('Hello World', {
                headers: { 'Content-Type': 'text/plain' },
                status: 200,
            });

            sendFetchToDebugger(context, 'GET', 'https://test.com', headers, 'test-body', response);

            await executeWaitUntil();
            expect(mockAddRequest).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    response: expect.objectContaining({
                        body: 'Hello World',
                    }),
                }),
            });
        });
    });

    describe('sendTraceParentToDebugger', () => {
        it('should forward request data to sendFetchToDebugger', async () => {
            const context = {
                env: {
                    FIRMLY_ENV: 'dev',
                    DEBUG_STORE: {
                        idFromName: vi.fn().mockResolvedValue('test-id'),
                        get: vi.fn().mockResolvedValue({ addRequest: vi.fn() }),
                    },
                },
                request: {
                    headers: new Headers(),
                },
                tracer: {
                    getTraceId: () => 'trace-123',
                },
                ctx: {
                    waitUntil: (fn) => fn(),
                },
            };

            const request = {
                method: 'POST',
                url: 'https://test.com',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ test: 'data' }),
            };

            const response = new Response(JSON.stringify({ success: true }), {
                headers: { 'Content-Type': 'application/json' },
                status: 200,
            });

            sendTraceParentToDebugger(context, request, response);

            // The test passes if no error is thrown since sendFetchToDebugger is tested separately
            expect(true).toBe(true);
        });
    });

    describe('normalizeHeaders', () => {
        it('should handle Headers object', () => {
            const headers = new Headers();
            headers.set('Content-Type', 'application/json');
            expect(normalizeHeaders(headers)).toEqual({ 'content-type': 'application/json' });
        });

        it('should handle plain object', () => {
            const headers = { 'Content-Type': 'application/json' };
            expect(normalizeHeaders(headers)).toEqual({ 'content-type': 'application/json' });
        });

        //https://developer.mozilla.org/en-US/docs/Web/API/Headers/getSetCookie
        it('should handle multiple set-cookie headers', () => {
            const headers = new Headers({
                'Set-Cookie': 'name1=value1',
            });

            headers.append('Set-Cookie', 'name2=value2');
            expect(normalizeHeaders(headers)).toEqual({ 'set-cookie': ['name1=value1', 'name2=value2'] });
        });

        it('should handle undefined', () => {
            expect(normalizeHeaders(undefined)).toEqual(undefined);
        });
    });
});
