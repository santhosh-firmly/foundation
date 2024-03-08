import { createContextMockWithFetch } from '../mocks/context.js';
import { gql } from '../../clients/graphql-client.js';
import { createFetchMock } from '../mocks/fetch.js';
import { jest } from '@jest/globals';

describe('graphql-client', () => {
    describe('simple usage', () => {
        it('should correctly perform a GET request with a persisted query', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            const graphqlResult = { graphqlresult: 'somedata' };
            createFetchMock()
                .get(
                    '/graphql?operationName=TESTING&variables={}&extensions={}?operationName=TESTING&variables=%7B%22var1%22%3A%22value1%22%7D&extensions=%7B%22extension1%22%3A%7B%22var2%22%3A%22value2%22%7D%7D',
                )
                .reply(200, { data: graphqlResult });
            const result = await gql(context, 'https://awesome.site/graphql?operationName=TESTING&variables={}&extensions={}', {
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
