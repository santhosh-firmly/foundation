import { AsyncLocalStorage } from 'node:async_hooks';

export const contextStore = new AsyncLocalStorage();
