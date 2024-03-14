import { createContextMockWithFetch } from '../mocks/context.js';
import { gql } from '../../clients/graphql-client.js';
import { createFetchMock } from '../mocks/fetch.js';
import { jest } from '@jest/globals';

describe('graphql-client', () => {
    describe('simple usage', () => {
        it('should correctly perform a POST request with a persisted query', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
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
    });
});
