import { getLogger } from './log.js';

const logger = getLogger('stream');

/**
 * the second argument must be used like this
 * const functionArray = [];
    functionArray.push({
        func: extractContentFromHtml,
        args: {
            context,
            cb: (contentFromHtml) => {
                yourVariableThatYouWantToSetWithTheContentFromHtml = contentFromHtml; // can be anything, string, number, object, array, etc.
            },
        },
    });
 * use mono-commerce/packages/adapter-mathishome/lib/cart.js as reference
 * @param {*} response 
 * @param {*} functionArray 
 */
export async function extractHtml(response, functionArray) {
    const rewriter = new HTMLRewriter();
    for (const obj of functionArray) {
        await obj.func(rewriter, obj.args);
    }
    await tryConsume(rewriter.transform(response).body);
}

export async function tryConsume(stream) {
    const reader = (stream.body || stream).getReader();
    try {
        while (!(await reader.read()).done);
    } catch (e) {
        logger.error('Error consuming stream', JSON.stringify(e, Object.getOwnPropertyNames(e)));
        throw e;
    } finally {
        await reader.releaseLock();
    }
}

export function createArrayStream() {
    const encoder = new TextEncoder();
    const openingBracket = encoder.encode('[');
    const closingBracket = encoder.encode(']');
    const comma = encoder.encode(',');
    let { readable, writable } = createTransformStream(encoder, openingBracket, closingBracket, comma);
    const writer = writable.getWriter();
    return { readable, writer };
}

function createTransformStream(encoder, openingBracket, closingBracket, separator) {
    return new TransformStream({
        start(controller) {
            controller.enqueue(openingBracket);
            this.shouldAddSeparator = false;
        },
        transform(chunk, controller) {
            if (this.shouldAddSeparator) {
                controller.enqueue(separator);
            } else {
                this.shouldAddSeparator = true;
            }
            if (typeof chunk === 'object') {
                controller.enqueue(encoder.encode(JSON.stringify(chunk)));
            } else {
                controller.enqueue(encoder.encode(chunk));
            }
        },
        flush(controller) {
            controller.enqueue(closingBracket);
        },
    });
}
