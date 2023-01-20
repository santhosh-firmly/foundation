import { getLogger } from './log.js';

const logger = getLogger('stream');

export async function tryConsume(stream) {
    try {
        const reader = stream.getReader();
        // eslint-disable-next-line no-await-in-loop
        while (!(await reader.read()).done) {
            /* NOOP */
        }
    } catch (e) {
        logger.error('Error consuming stream', e);
    }
}
