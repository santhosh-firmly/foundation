import { jest } from '@jest/globals';

export function createTracerMock(spans) {
    return {
        startChildSpan: jest.fn().mockImplementation(() => {
            const span = {
                addRequest: jest.fn(),
                addResponse: jest.fn(),
                addData: jest.fn(),
                finish: jest.fn(),
                eventMeta: {
                    trace: {
                        getHeaders: jest.fn().mockReturnValue({
                            tracestate: 'tracestate',
                            traceparent: 'traceparent',
                        }),
                    },
                },
            };

            spans?.push?.(span);
            return span;
        }),
    };
}
