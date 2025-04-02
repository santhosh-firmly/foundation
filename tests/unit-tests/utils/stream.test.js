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
            
            // Write some test data
            await writer.write('first');
            await writer.write('second');
            await writer.write({ key: 'value' });
            await writer.close();

            // Read the stream
            const reader = readable.getReader();
            const chunks = [];
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
            }

            // Convert chunks to string and parse
            const result = JSON.parse(new TextDecoder().decode(new Uint8Array(chunks)));
            
            // Verify the output
            expect(result).toEqual(['first', 'second', { key: 'value' }]);
        }, 1000); // Added timeout

        it('should handle empty stream', async () => {
            const { readable, writer } = createArrayStream();
            await writer.close();

            const reader = readable.getReader();
            const chunks = [];
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
            }

            const result = JSON.parse(new TextDecoder().decode(new Uint8Array(chunks)));
            expect(result).toEqual([]);
        }, 1000); // Added timeout
    });
});
