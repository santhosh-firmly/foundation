import { describe, it, expect, vi, beforeEach } from 'vitest';

import { handleMetrics } from '../../../../server/frameworks/sveltekit.js';
import * as RequestTracerModule from '../../../../server/metrics/honeycomb/request-tracer.js';

describe('handleMetrics', () => {
    const mockEvent = {
        request: new Request('https://example.com'),
        platform: {
            env: {
                HONEYCOMB_API_KEY: 'test-key',
                HONEYCOMB_DATASET: 'test-dataset',
            },
            context: {
                waitUntil: vi.fn(),
                executeWaitUntil: vi.fn(),
            },
        },
        route: {
            id: 'test-route',
        },
    };

    const mockConfig = {
        serviceName: 'test-service',
        version: '1.0.0',
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should return a handle function', () => {
        const handle = handleMetrics(mockConfig);
        expect(typeof handle).toBe('function');
    });

    it('should skip tracing if Honeycomb credentials are not present', async () => {
        const mockResolve = vi.fn().mockResolvedValue(new Response());
        const eventWithoutHoneycomb = {
            ...mockEvent,
            platform: {
                ...mockEvent.platform,
                env: {},
            },
        };

        const handle = handleMetrics();
        await handle({ event: eventWithoutHoneycomb, resolve: mockResolve });
        const RequestTracerSpy = vi.spyOn(RequestTracerModule, 'RequestTracer');

        expect(RequestTracerSpy).not.toHaveBeenCalled();
        expect(mockResolve).toHaveBeenCalledWith(eventWithoutHoneycomb);
    });

    it('should handle successful requests', async () => {
        const mockResponse = new Response();
        const mockResolve = vi.fn().mockResolvedValue(mockResponse);

        const RequestTracerSpy = vi.spyOn(RequestTracerModule, 'RequestTracer').mockImplementation(() => {
            return {
                executeWaitUntil: vi.fn(),
                finish: vi.fn(),
            };
        });

        const handle = handleMetrics(mockConfig);
        const response = await handle({ event: mockEvent, resolve: mockResolve });

        expect(response).toBe(mockResponse);
        const mockTracer = RequestTracerSpy.mock.results[0].value;
        expect(mockTracer.finish).toHaveBeenCalledWith(mockResponse);
    });

    it('should handle errors and finish tracing with error', async () => {
        const mockError = new Error('Test error');
        const mockResolve = vi.fn().mockRejectedValue(mockError);
        const mockExecuteWaitUntil = vi.fn();
        const mockFinish = vi.fn();

        vi.spyOn(RequestTracerModule, 'RequestTracer').mockImplementation(() => ({
            executeWaitUntil: mockExecuteWaitUntil,
            finish: mockFinish,
        }));

        const handle = handleMetrics(mockConfig);
        await expect(handle({ event: mockEvent, resolve: mockResolve })).rejects.toThrow(mockError);

        expect(mockFinish).toHaveBeenCalledWith(undefined, mockError);
        expect(mockExecuteWaitUntil).toHaveBeenCalledWith(mockEvent.platform.env);
    });
});
