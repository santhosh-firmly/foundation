import { jest } from '@jest/globals';
import nock from 'nock';
import { createContextMockWithFetch } from '../mocks/context.js';
import { request, get, post, put, del, patch } from '../../clients/http-client.js';

const successJsonResponse = { success: 'ok' };
const errorJsonResponse = { success: 'not ok' };
const htmlResponse = '<div> I am a subdiv <div>';

describe('http-client', () => {
    describe('simple usage', () => {
        it('should correctly perform a request with formData', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(200, successJsonResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                formData: {
                    hello: 'world',
                },
            };
            const result = await request(context, options);
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly perform a request with body', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(200, successJsonResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                body: 'hey',
            };
            const result = await request(context, options);
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly perform a request with json', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(200, successJsonResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };
            const result = await request(context, options);
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly perform a request returning a html', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(200, htmlResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };
            const result = await request(context, options);
            expect(result.body).toEqual(htmlResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('cookie management', () => {
        it('should pass cookies if passing noCookieJar as false', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world; Path", "/; domain", "awesome.site',
                    },
                },
            });
            nock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
                .post('/')
                .reply(200, htmlResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                noCookieJar: false,
            };
            const result = await request(context, options);
            expect(result.body).toEqual(htmlResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should not pass cookies if passing noCookieJar as true', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });
            nock('https://awesome.site', { badheaders: ['cookie'] })
                .post('/')
                .reply(200, htmlResponse);
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                noCookieJar: true,
            };
            const result = await request(context, options);
            expect(result.body).toEqual(htmlResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should retrieve cookies from request and save', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });
            nock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
                .post('/')
                .reply(200, htmlResponse, {
                    'set-cookie': 'hi=world; Path=/; domain=awesome.site',
                });
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };
            await request(context, options);
            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')['awesome.site'].hi).toEqual('world; Path=/; domain=awesome.site');
        });
        it('should retrieve and forward cookies from request and save if redirectCookiesTo was used', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });
            nock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
                .post('/')
                .reply(200, htmlResponse, {
                    'set-cookie': 'hi=world; Path=/; domain=awesome.site',
                });
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                redirectCookiesTo: 'regular.site',
            };
            await request(context, options);
            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')['regular.site'].hi).toEqual('world; Path=/; domain=awesome.site');
        });
        it('should not retrieve cookies from request if passing noCookieJar as true', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });
            nock('https://awesome.site').post('/').reply(200, htmlResponse, {
                'set-cookie': 'hi=world;',
            });
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                noCookieJar: true,
            };
            await request(context, options);
            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')['awesome.site'].hi).toEqual(undefined);
        });
    });

    describe('Redirect following behavior', () => {
        it('should correctly follow 302 responses changing the method and not sending body', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .post('/', 'some body here')
                .reply(302, null, { location: 'https://awesome.site/redirection' })
                .get('/redirection', '')
                .reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { body: 'some body here' });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 302 responses changing the method and not sending json', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .post('/', { some: 'body' })
                .reply(302, null, { location: 'https://awesome.site/redirection' })
                .get('/redirection', '')
                .reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { json: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 302 responses changing the method and not sending form data', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .post('/', 'some=body')
                .reply(302, null, { location: 'https://awesome.site/redirection' })
                .get('/redirection', '')
                .reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { formData: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 308 responses maintaining the method and body', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .post('/', 'some body here')
                .reply(308, null, { location: 'https://awesome.site/redirection' })
                .post('/redirection', 'some body here')
                .reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { body: 'some body here' });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 308 responses maintaining the method and json', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .patch('/', { some: 'body' })
                .reply(308, null, { location: 'https://awesome.site/redirection' })
                .patch('/redirection', { some: 'body' })
                .reply(200, successJsonResponse);

            const result = await patch(context, 'https://awesome.site/', { json: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 307 responses maintaining the method and form data', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .delete('/', 'some=body')
                .reply(307, null, { location: 'https://awesome.site/redirection' })
                .delete('/redirection', 'some=body')
                .reply(200, successJsonResponse);

            const result = await del(context, 'https://awesome.site/', { formData: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should not follow redirects without "location" header', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/', 'some=body').reply(302, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { formData: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(302);
        });
    });

    describe('GET function', () => {
        it('should correctly perform a get request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').get('/').reply(200, successJsonResponse);

            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly fail a get request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').get('/').reply(400, errorJsonResponse);

            await expect(get(context, 'https://awesome.site/')).rejects.toEqual({
                error: errorJsonResponse,
                statusCode: 400,
                message: JSON.stringify(errorJsonResponse),
            });
        });
        it('should not include a content-type header', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site')
                .get('/')
                .reply(200, function () {
                    expect(Object.keys(this.req.headers)).not.toContain('content-type');
                    return successJsonResponse;
                });

            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('POST function', () => {
        it('should correctly perform a post request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a post request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').post('/').reply(400, errorJsonResponse);

            await expect(post(context, 'https://awesome.site/')).rejects.toEqual({
                error: errorJsonResponse,
                statusCode: 400,
                message: JSON.stringify(errorJsonResponse),
            });
        });
    });

    describe('PUT function', () => {
        it('should correctly perform a put request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').put('/').reply(200, successJsonResponse);

            const result = await put(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a put request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').put('/').reply(400, errorJsonResponse);

            await expect(put(context, 'https://awesome.site/')).rejects.toEqual({
                error: errorJsonResponse,
                statusCode: 400,
                message: JSON.stringify(errorJsonResponse),
            });
        });
    });

    describe('DELETE function', () => {
        it('should correctly perform a delete request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').delete('/').reply(200, successJsonResponse);

            const result = await del(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a del request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').delete('/').reply(400, errorJsonResponse);

            await expect(del(context, 'https://awesome.site/')).rejects.toEqual({
                error: errorJsonResponse,
                statusCode: 400,
                message: JSON.stringify(errorJsonResponse),
            });
        });
    });

    describe('PATCH function', () => {
        it('should correctly perform a patch request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').patch('/').reply(200, successJsonResponse);

            const result = await patch(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly fail a patch request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            nock('https://awesome.site').patch('/').reply(400, errorJsonResponse);

            await expect(patch(context, 'https://awesome.site/')).rejects.toEqual({
                error: errorJsonResponse,
                statusCode: 400,
                message: JSON.stringify(errorJsonResponse),
            });
        });
    });
});
