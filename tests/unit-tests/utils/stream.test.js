import { describe, expect, it, vi } from 'vitest';

import { extractHtml, tryConsume, createArrayStream } from '../../../utils/stream.js';

async function verifyIfClosed(readableStream) {
    let closed = false;
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 0));
    const closedPromise = readableStream.getReader().closed.then(() => {
        closed = true;
    });

    await Promise.race([closedPromise, timeoutPromise]);

    return closed;
}

describe('Stream module', () => {
    describe('extractHtml', () => {
        it('should process HTML with HTMLRewriter and consume the stream', async () => {
            const mockResponse = new Response('<html><body>Test</body></html>', {
                headers: { 'Content-Type': 'text/html' },
            });

            const mockFunc = vi.fn(async (rewriter) => {
                rewriter.on('body', {
                    element() {},
                });
            });

            const functionArray = [{ func: mockFunc, args: { selector: 'body' } }];

            await extractHtml(mockResponse, functionArray);

            expect(mockFunc).toHaveBeenCalledTimes(1);
            expect(mockFunc).toHaveBeenCalledWith(expect.any(Object), { selector: 'body' });
        });

        it('should handle multiple functions in the array', async () => {
            const mockResponse = new Response('<html><body><div>Test</div></body></html>', {
                headers: { 'Content-Type': 'text/html' },
            });

            const mockFunc1 = vi.fn(async (rewriter) => {
                rewriter.on('body', {
                    element() {},
                });
            });

            const mockFunc2 = vi.fn(async (rewriter) => {
                rewriter.on('div', {
                    element() {},
                });
            });

            const functionArray = [
                { func: mockFunc1, args: {} },
                { func: mockFunc2, args: {} },
            ];

            await extractHtml(mockResponse, functionArray);

            expect(mockFunc1).toHaveBeenCalledTimes(1);
            expect(mockFunc2).toHaveBeenCalledTimes(1);
        });

        it('should handle empty function array', async () => {
            const mockResponse = new Response('<html><body>Test</body></html>', {
                headers: { 'Content-Type': 'text/html' },
            });

            await expect(extractHtml(mockResponse, [])).resolves.not.toThrow();
        });
    });

    describe('tryConsume', () => {
        it('should drain the stream information', async () => {
            const readableStream = new ReadableStream({
                start(controller) {
                    controller.enqueue('some bytes here');
                    controller.close();
                },
            });

            await tryConsume(readableStream);
            await expect(verifyIfClosed(readableStream)).resolves.toBe(true);
        });

        it('should handle errors during stream consumption', async () => {
            const errorStream = new ReadableStream({
                start(controller) {
                    controller.error(new Error('Test error'));
                },
            });

            await expect(tryConsume(errorStream)).rejects.toThrow('Test error');
        });
    });

    describe('createArrayStream', () => {
        it('should create a stream that outputs array format', async () => {
            const { readable, writer } = createArrayStream();

            // Write test data sequentially to avoid race conditions
            writer.write('"first"');
            writer.write('"second"');
            writer.write({ key: 'value' });
            writer.close();

            // Read the stream
            const reader = readable.getReader();
            const chunks = [];

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(new TextDecoder().decode(value));
            }
            // Convert chunks to string and parse
            const result = JSON.parse(chunks.join(''));
            expect(result).toEqual(['first', 'second', { key: 'value' }]);
        }, 1000); // Add 1 second timeout
    });
});
