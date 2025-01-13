import { describe, expect, it } from 'vitest';

import { tryConsume } from '../../../utils/stream.js';

async function verifyIfClosed(readableStream) {
    let closed = false;
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 0));
    const closedPromise = readableStream.getReader().closed.then(() => {
        closed = true;
    });

    await Promise.race([closedPromise, timeoutPromise]);

    return closed;
}

describe('Steam module', () => {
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
    });
});
