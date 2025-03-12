import { vi } from 'vitest';

export function createTracerMock(spans) {
    return {
        startChildSpan: vi.fn().mockImplementation(() => {
            const span = {
                addRequest: vi.fn(),
                addResponse: vi.fn(),
                log: vi.fn(),
                addData: vi.fn(),
                finish: vi.fn(),
                eventMeta: {
                    trace: {
                        getHeaders: vi.fn().mockReturnValue({
                            tracestate: 'tracestate',
                            traceparent: 'traceparent',
                        }),
                    },
                },
            };

            spans?.push?.(span);
            return span;
        }),
        setError: vi.fn(),
        executeWaitUntil: vi.fn(),
        finish: vi.fn(),
    };
}
