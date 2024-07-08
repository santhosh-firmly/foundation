import { contextStore } from '../server/stores.js';

export default async function sleep(ms) {
    return new Promise((resolve) => {
        const tracer = contextStore.getStore()?.tracer;
        if (tracer) {
            const childSpan = tracer.startChildSpan(`sleep`, `sleep ${ms} ms`);
            // set timeout is async
            setTimeout(() => {
                childSpan.finish();
                resolve();
            }, ms);
        } else {
            setTimeout(resolve, ms);
        }
    });
}
