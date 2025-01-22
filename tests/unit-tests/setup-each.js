import { fetchMock } from 'cloudflare:test';
import { afterEach, beforeEach, vi } from 'vitest';

globalThis.mockedFetch = globalThis.mockedFetch || globalThis.fetch;
let mockNotMatchedErrors;

function spyMockAgent() {
    mockNotMatchedErrors = [];

    // Get the agent from the fetchMock
    const agentSymbol = Object.getOwnPropertySymbols(fetchMock).find((s) => s.description === 'agent');
    const agent = fetchMock[agentSymbol];

    // Wrap the dispatch method of the agent to monitor for MockNotMatchedError
    const originalAgentDispatch = agent.dispatch.bind(agent);
    vi.spyOn(agent, 'dispatch').mockImplementation(async (...args) => {
        try {
            const result = await originalAgentDispatch(...args);
            if (result === false) {
                mockNotMatchedErrors.push(args);
            }
            return result;
        } catch (error) {
            if (error.name === 'MockNotMatchedError') {
                mockNotMatchedErrors.push(args);
            }
            throw error;
        }
    });
}

beforeEach(async () => {
    // Make sure there is no network used during the UTs.
    // UTs must be self contained
    // Throw when no matching mocked request is found
    // (see https://undici.nodejs.org/#/docs/api/fetchMock?id=fetchMockdisablenetconnect)
    vi.resetModules();
    fetchMock.activate();
    fetchMock.disableNetConnect();
    spyMockAgent();
});

afterEach(async () => {
    if (mockNotMatchedErrors.length > 0) {
        throw new Error('There were unmocked HTTP requests' + JSON.stringify(mockNotMatchedErrors, null, 2));
    }

    try {
        fetchMock.assertNoPendingInterceptors();
    } finally {
        const clientsSymbol = Object.getOwnPropertySymbols(fetchMock).find((s) => s.description === 'clients');
        fetchMock[clientsSymbol].clear();
    }
});
