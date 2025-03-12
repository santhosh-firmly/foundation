import { AsyncLocalStorage } from 'node:async_hooks';

export const contextStore = new AsyncLocalStorage();
export const parentSpanStore = new AsyncLocalStorage();

export function getContext() {
    return contextStore.getStore();
}
