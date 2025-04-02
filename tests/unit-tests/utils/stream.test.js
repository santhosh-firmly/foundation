import { describe, expect, it } from 'vitest';

import { tryConsume, createArrayStream } from '../../../utils/stream.js';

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
            
            // Write test data and close immediately
            await Promise.all([
                writer.write('first'),
                writer.write('second'),
                writer.write({ key: 'value' }),
                writer.close()
            ]);

            // Read the stream with a timeout
            const reader = readable.getReader();
            const chunks = [];
            const timeout = setTimeout(() => {
                reader.cancel();
            }, 5000); // 5 second timeout

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    chunks.push(value);
                }
            } finally {
                clearTimeout(timeout);
                await reader.releaseLock();
            }

            // Convert chunks to string and parse
            const result = JSON.parse(new TextDecoder().decode(new Uint8Array(chunks)));
            expect(result).toEqual(['first', 'second', { key: 'value' }]);
        });

        it('should handle empty stream', async () => {
            const { readable, writer } = createArrayStream();
            await writer.close();

            const reader = readable.getReader();
            const chunks = [];
            const timeout = setTimeout(() => {
                reader.cancel();
            }, 5000); // 5 second timeout

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    chunks.push(value);
                }
            } finally {
                clearTimeout(timeout);
                await reader.releaseLock();
            }

            const result = JSON.parse(new TextDecoder().decode(new Uint8Array(chunks)));
            expect(result).toEqual([]);
        });
    });
});
