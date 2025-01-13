import { fetchMock } from 'cloudflare:test';
import { afterEach, beforeEach, vi } from 'vitest';

globalThis.mockedFetch = globalThis.mockedFetch || globalThis.fetch;

beforeEach(async () => {
    // Make sure there is no network used during the UTs.
    // UTs must be self contained
    // Throw when no matching mocked request is found
    // (see https://undici.nodejs.org/#/docs/api/fetchMock?id=fetchMockdisablenetconnect)
    vi.resetModules();
    fetchMock.activate();
    fetchMock.disableNetConnect();
});

afterEach(async () => {
    try {
        fetchMock.assertNoPendingInterceptors();
    } finally {
        const clientsSymbol = Object.getOwnPropertySymbols(fetchMock).find((s) => s.description === 'clients');
        fetchMock[clientsSymbol].clear();
    }
});
