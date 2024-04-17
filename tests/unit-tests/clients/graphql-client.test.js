import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fetchMock } from 'cloudflare:test';
import { createContextMockWithFetch } from '../mocks/context.js';
import { gql } from '../../../clients/graphql-client.js';
import { createFetchMock } from '../mocks/fetch.js';

beforeEach(async () => {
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

describe('graphql-client', () => {
    describe('when called with a GET request', () => {
        it('should call the remote endpoint', async () => {
            const context = createContextMockWithFetch();
            const graphqlResult = { graphqlresult: 'somedata' };
            createFetchMock()
                .get(
                    '/graphql?extensions=%7B%22extension1%22%3A%7B%22var2%22%3A%22value2%22%7D%7D&operationName=TESTING&variables=%7B%22var1%22%3A%22value1%22%7D',
                )
                .reply(200, { data: graphqlResult });
            const result = await gql(context, 'https://awesome.site/graphql', {
                operationName: 'TESTING',
                useGet: true,
                variables: {
                    var1: 'value1',
                },
                extensions: {
                    extension1: {
                        var2: 'value2',
                    },
                },
            });

            expect(result).toEqual(graphqlResult);
        });
    });

    describe('when called with a POST request', () => {
        it('should call the remote endpoint', async () => {
            const context = createContextMockWithFetch();
            const graphqlResult = { graphqlresult: 'somedata' };
            createFetchMock()
                .post('/graphql', {
                    operationName: 'TESTING',
                    variables: {
                        var1: 'value1',
                    },
                    extensions: {
                        extension1: {
                            var2: 'value2',
                        },
                    },
                })
                .reply(200, { data: graphqlResult });
            const result = await gql(context, 'https://awesome.site/graphql', {
                operationName: 'TESTING',
                variables: {
                    var1: 'value1',
                },
                extensions: {
                    extension1: {
                        var2: 'value2',
                    },
                },
            });

            expect(result).toEqual(graphqlResult);
        });

        it('should add operationName to the query params if needed', async () => {
            const context = createContextMockWithFetch();
            const graphqlResult = { graphqlresult: 'somedata' };
            createFetchMock()
                .post('/graphql?operationName=TESTING', {
                    operationName: 'TESTING',
                    variables: {
                        var1: 'value1',
                    },
                    extensions: {
                        extension1: {
                            var2: 'value2',
                        },
                    },
                })
                .reply(200, { data: graphqlResult });
            const result = await gql(context, 'https://awesome.site/graphql', {
                addQueryParam: true,
                operationName: 'TESTING',
                variables: {
                    var1: 'value1',
                },
                extensions: {
                    extension1: {
                        var2: 'value2',
                    },
                },
            });

            expect(result).toEqual(graphqlResult);
        });

        it('should add query when applicable', async () => {
            const context = createContextMockWithFetch();
            const graphqlResult = { graphqlresult: 'somedata' };
            createFetchMock()
                .post('/graphql', {
                    operationName: 'TESTING',
                    variables: {
                        var1: 'value1',
                    },
                    query: 'query testing() {}',
                })
                .reply(200, { data: graphqlResult });
            const result = await gql(context, 'https://awesome.site/graphql', {
                operationName: 'TESTING',
                variables: {
                    var1: 'value1',
                },
                query: 'query testing() {}',
            });

            expect(result).toEqual(graphqlResult);
        });
    });

    describe('when responds with error', () => {
        it('should throw and exception', async () => {
            const context = createContextMockWithFetch();
            createFetchMock()
                .post('/graphql', {
                    operationName: 'TESTING',
                    variables: {
                        var1: 'value1',
                    },
                    query: 'query testing() {}',
                })
                .reply(200, {
                    error: {
                        message: 'Error happened',
                        code: '123',
                    },
                });

            await expect(
                gql(context, 'https://awesome.site/graphql', {
                    operationName: 'TESTING',
                    variables: {
                        var1: 'value1',
                    },
                    query: 'query testing() {}',
                }),
            ).rejects.toEqual({
                code: '123',
                message: 'Error happened',
            });
        });
    });
});
