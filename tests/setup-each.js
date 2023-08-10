globalThis.mockedFetch = globalThis.mockedFetch || globalThis.fetch;

// Get correctly set up `MockAgent`
const mockAgent = globalThis.getMiniflareFetchMock();

// Make sure there is no network used during the UTs.
// UTs must be self contained
// Throw when no matching mocked request is found
// (see https://undici.nodejs.org/#/docs/api/MockAgent?id=mockagentdisablenetconnect)
mockAgent.disableNetConnect();

afterEach(async () => {
    try {
        mockAgent.assertNoPendingInterceptors();
    } finally {
        const clientsSymbol = Object.getOwnPropertySymbols(mockAgent).find((s) => s.description === 'clients');
        mockAgent[clientsSymbol].clear();
    }
});
