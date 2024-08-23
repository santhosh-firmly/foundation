import { contextStore } from '../server/stores.js';

export default async function sleep(ms) {
    return new Promise((resolve) => {
        console.log("in sleep")
        const tracer = contextStore.getStore()?.tracer;
        console.log(contextStore.getStore().tracer)
        if (tracer) {
            const childSpan = tracer.startChildSpan(`sleep ${ms} ms`, `sleep`);
            // set timeout is async
            setTimeout(() => {
                childSpan.finish();
                console.log("sleep Done")
                resolve();
            }, ms);
        } else {
            setTimeout(resolve, ms);
        }
    });
}
