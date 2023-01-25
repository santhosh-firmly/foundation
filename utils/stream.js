import { getLogger } from './log.js';

const logger = getLogger('stream');

export async function tryConsume(stream) {
    const reader = stream.getReader();
    try {
        // eslint-disable-next-line no-await-in-loop
        while (!(await reader.read()).done);
    } catch (e) {
        logger.error('Error consuming stream', e);
    } finally {
        await reader.releaseLock();
    }
}
