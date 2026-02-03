import { describe, expect, it, vi } from 'vitest';

import { del, get, head, patch, post, put, request } from '../../../clients/http-client.js';
import { createContextMockWithFetch, createContextMockWithFetchAndNoCookieJar, createContextMockWithProxyThroughtEnv } from '../mocks/context.js';
import { createFetchMock } from '../mocks/fetch.js';

vi.mock('../../../utils/log.js', async (importOriginal) => ({ ...(await importOriginal()) }));

const successJsonResponse = { success: 'ok' };
const errorJsonResponse = { success: 'not ok' };
const htmlResponse = '<div> I am a subdiv <div>';

describe('http-client', () => {
    describe('simple usage', () => {
        it('should correctly perform a request with formData', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().post('/').reply(200, successJsonResponse);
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
            createFetchMock().post('/').reply(200, successJsonResponse);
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
            createFetchMock().post('/').reply(200, successJsonResponse);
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
            createFetchMock().post('/').reply(200, htmlResponse);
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

    describe('proxy', () => {
        it('should call egress service via binding if proxyV2 flag is set and a service binding is available', async () => {
            const bindingMock = vi.fn().mockResolvedValue({
                status: 200,
                text: async () => {
                    return JSON.stringify({ hello: 'world' });
                },
                json: async () => {
                    return { hello: 'world' };
                },
                headers: new Headers({
                    'content-type': 'application/json',
                }),
            });

            const context = createContextMockWithFetch(
                {},
                {
                    egress: {
                        fetch: bindingMock,
                    },
                },
            );

            const response = await request(context, {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                proxyV2: true,
            });

            expect(bindingMock).toHaveBeenCalled();
            expect(response.json).toEqual({ hello: 'world' });
        });

        it('should call egress service via url if proxyV2 flag is set and a service binding is not available', async () => {
            const context = createContextMockWithFetch(
                {},
                {
                    EGRESS_URL: 'egress.firmlyai.org',
                },
            );

            createFetchMock('https://egress.firmlyai.org').post('/').reply(200, { hello: 'response' });

            const response = await request(context, {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                proxyV2: true,
            });

            expect(response.json).toEqual({ hello: 'response' });
        });

        it('should use proxy if passing proxyThrough', async () => {
            const context = createContextMockWithProxyThroughtEnv();

            createFetchMock('https://sfo.proxy.com').post('/').reply(200, { hello: 'response' });

            const result = await request(context, {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                proxyThrough: 'SFO',
            });

            expect(result.json).toEqual({ hello: 'response' });
        });
        it('should use access client id and secret if passing proxyThrough', async () => {
            const context = createContextMockWithProxyThroughtEnv();

            createFetchMock('https://sfo.proxy.com', {
                reqheaders: { 'cf-access-client-id': '123', 'cf-access-client-secret': '456' },
            })
                .post('/')
                .reply(200, { hello: 'response' });

            const result = await request(context, {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
                proxyThrough: 'SFO',
            });

            expect(result.json).toEqual({ hello: 'response' });
        });
        it('should fallback to other proxies if the API call fails before giving up', async () => {
            const context = createContextMockWithProxyThroughtEnv();
            context.env.PROXY_SFO = 'sfo.proxy.com';
            context.env.PROXY_NYC = 'nyc.proxy.com';
            context.env.PROXY_ORD = 'ord.proxy.com';
            context.env.PROXY_LAX = 'lax.proxy.com';
            context.env.PROXY_IAD = 'iad.proxy.com';
            context.env.PROXY_SEA = 'sea.proxy.com';
            context.env.PROXY_EWR = 'ewr.proxy.com';
            context.env.PROXY_PHX = 'phx.proxy.com';
            context.env.PROXY_MIA = 'mia.proxy.com';
            context.env.PROXY_BWI = 'bwi.proxy.com';
            context.env.PROXY_MCO = 'mco.proxy.com';
            context.env.PROXY_MDW = 'mdw.proxy.com';

            createFetchMock('https://sfo.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://nyc.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://ord.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://lax.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://iad.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://sea.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://ewr.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://phx.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://mia.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://bwi.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://mco.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });
            createFetchMock('https://mdw.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(500, { error: true });

            await expect(
                request(context, {
                    url: 'https://api.awesome.site/',
                    method: 'POST',
                    json: {
                        hello: 'world',
                    },
                    maxRetryCount: 1,
                    proxyThrough: 'SFO',
                }),
            ).rejects.toThrow('ALERT: All proxies exhausted for merchant');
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
            createFetchMock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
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
        it('should not pass cookies if it doesnt have session state', async () => {
            const context = createContextMockWithFetchAndNoCookieJar({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock('https://awesome.site').post('/').reply(200, htmlResponse);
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
            createFetchMock('https://awesome.site', { badheaders: ['cookie'] })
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
            createFetchMock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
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
        it('should warn if set-cookie header comes with a different domain', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });
            createFetchMock('https://awesome.site', { reqheaders: { cookie: 'hello=world' } })
                .post('/')
                .reply(200, htmlResponse, {
                    'set-cookie': 'anycookie=anyvalue; Path=/; domain=google.com',
                });
            const options = {
                url: 'https://awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };

            const warnLoggerMock = vi.fn();
            const loggerMock = await import('../../../utils/log.js');
            loggerMock.getLogger = vi.fn().mockReturnValue({
                warn: warnLoggerMock,
            });

            const httpClient = await import('../../../clients/http-client.js');
            await httpClient.request(context, options);
            const sessionState = await context.getSessionState();

            expect(warnLoggerMock).toBeCalledWith('awesome.site cannot write cookies to google.com jar');
            expect(sessionState.get('cookieJar')['google.com']).toBeFalsy();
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
            createFetchMock().post('/').reply(200, htmlResponse, {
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
        it('Should get cookies from all subdomains before sending the request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'api.awesome.site': {
                        hello_api: 'world_api; domain=api.awesome.site',
                    },
                    'awesome.site': {
                        hello: 'world',
                    },
                },
            });

            createFetchMock('https://api.awesome.site', { reqheaders: { cookie: 'hello_api=world_api; hello=world' } })
                .post('/')
                .reply(200, htmlResponse, {
                    'set-cookie': 'hi_api=world_api; domain=api.awesome.site',
                });

            const options = {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };
            await request(context, options);

            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')['api.awesome.site']).toEqual({
                hello_api: 'world_api; domain=api.awesome.site',
                hi_api: 'world_api; domain=api.awesome.site',
            });

            expect(sessionState.get('cookieJar')['awesome.site']).toEqual({
                hello: 'world',
            });
        });
        it('When using a proxy, host domain must be used instead of proxy domain for cookie management purposes', async () => {
            const context = createContextMockWithProxyThroughtEnv();

            createFetchMock('https://sfo.proxy.com').post('/').reply(200, { hello: 'response' }, { 'set-cookie': 'hi=world; Path=/; domain=api.awesome.site' });

            const options = {
                url: 'https://api.awesome.site/',
                method: 'POST',
                proxyThrough: 'SFO',
                json: {
                    hello: 'world',
                },
            };
            await request(context, options);

            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')).toEqual({
                'api.awesome.site': {
                    hi: 'world; Path=/; domain=api.awesome.site',
                },
            });
        });
        it('Should not fail if cookies are undefined', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
                cookieJar: {
                    'awesome.site': {
                        hello: undefined,
                    },
                },
            });

            createFetchMock('https://api.awesome.site', { reqheaders: { cookie: 'hello=' } })
                .post('/')
                .reply(200, htmlResponse);

            const options = {
                url: 'https://api.awesome.site/',
                method: 'POST',
                json: {
                    hello: 'world',
                },
            };
            const result = await request(context, options);

            expect(result.statusCode).toEqual(200);
            expect(result.body).toEqual(htmlResponse);

            const sessionState = await context.getSessionState();
            expect(sessionState.get('cookieJar')['awesome.site'].hello).toBeUndefined();
        });
        it('Should not add user agent when the option is set', async () => {
            const context = createContextMockWithFetch();

            vi.spyOn(context, 'fetch').mockImplementation(async (url, options) => {
                const headersMap = new Headers(options.headers);
                expect(headersMap.get('user-agent')).toBeNull();

                return new Response('ok');
            });

            const options = {
                url: 'https://api.awesome.site/',
                method: 'POST',
                noUserAgent: true,
                json: {
                    hello: 'world',
                },
            };
            await request(context, options);
        });
    });

    describe('Redirect following behavior', () => {
        it('should correctly follow 302 responses changing the method and not sending body', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock()
                .post('/', 'some body here')
                .reply(302, null, { location: 'https://awesome.site/redirection' })
                .get('/redirection', '')
                .reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { body: 'some body here' });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should follow relative redirects', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().post('/', 'some body here').reply(302, null, { location: '/redirection' }).get('/redirection', '').reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { body: 'some body here' });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 302 responses changing the method and not sending json', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock()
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
            createFetchMock().post('/', 'some=body').reply(302, null, { location: 'https://awesome.site/redirection' }).get('/redirection', '').reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { formData: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly follow 308 responses maintaining the method and body', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock()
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
            createFetchMock()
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
            createFetchMock()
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
            createFetchMock().post('/', 'some=body').reply(302, successJsonResponse);

            const result = await post(context, 'https://awesome.site/', { formData: { some: 'body' } });
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(302);
        });
        it('should set cookies during redirects', async () => {
            const context = createContextMockWithFetch();
            createFetchMock().get('/').reply(302, successJsonResponse, { location: 'https://awesome.site/testing', 'set-cookie': 'hi=world; Path=/; domain=awesome.site' });

            createFetchMock('https://awesome.site', { reqheaders: { cookie: 'hi=world' } })
                .get('/testing')
                .reply(200, htmlResponse);

            const result = await get(context, 'https://awesome.site/');
            expect(result.body).toEqual(htmlResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('HEAD function', () => {
        it('should correctly perform a head request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().head('/').reply(200, successJsonResponse);

            const result = await head(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('GET function', () => {
        it('should correctly perform a get request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().get('/').reply(200, successJsonResponse);

            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should not process the response if option is set', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().get('/').reply(200, successJsonResponse);

            const result = await get(context, 'https://awesome.site/', { processResponse: false });
            expect(result).toBeInstanceOf(Response);
        });
        it('should correctly fail a get request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().get('/').reply(400, errorJsonResponse);

            await expect(get(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: errorJsonResponse,
                    statusCode: 400,
                    message: JSON.stringify(errorJsonResponse),
                }),
            );
        });
        it('should not include a content-type header', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });

            const response = new Response('{"result": 123}', { headers: { 'content-type': 'application/json' } });
            context.fetch = vi.fn().mockResolvedValue(response);

            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual({ result: 123 });
            expect(context.fetch).toHaveBeenCalledTimes(1);
            expect(context.fetch.mock.calls[0][1].headers['Content-Type']).toBeUndefined();
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly retry and preform a get request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().get('/').reply(500, errorJsonResponse);
            createFetchMock().get('/').reply(500, errorJsonResponse);
            createFetchMock().get('/').reply(200, successJsonResponse);
            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should have a max retry count of 3', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().get('/').reply(500, errorJsonResponse);
            createFetchMock().get('/').reply(500, errorJsonResponse);
            createFetchMock().get('/').reply(500, errorJsonResponse);
            await expect(get(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: {
                        success: 'not ok',
                    },
                    message: '{"success":"not ok"}',
                    statusCode: 500,
                }),
            );
        });
        it('should retry on network failures', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });

            vi.spyOn(context, 'fetch').mockImplementationOnce(async () => {
                throw new Error('Network connection lost');
            });

            createFetchMock().get('/').reply(200, successJsonResponse);
            const result = await get(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should stopping retry on network failures if max retry count is reached', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });

            vi.spyOn(context, 'fetch').mockImplementation(async () => {
                throw new Error('Network connection lost');
            });

            await expect(get(context, 'https://awesome.site/')).rejects.toEqual(new Error('Network connection lost'));
        });
    });

    describe('POST function', () => {
        it('should correctly perform a post request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().post('/').reply(200, successJsonResponse);

            const result = await post(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a post request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().post('/').reply(400, errorJsonResponse);

            await expect(post(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: errorJsonResponse,
                    statusCode: 400,
                    message: JSON.stringify(errorJsonResponse),
                }),
            );
        });
        it('should correctly retry and preform a post request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().post('/').reply(500, errorJsonResponse);
            createFetchMock().post('/').reply(500, errorJsonResponse);
            createFetchMock().post('/').reply(200, successJsonResponse);
            const result = await post(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('PUT function', () => {
        it('should correctly perform a put request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().put('/').reply(200, successJsonResponse);

            const result = await put(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a put request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().put('/').reply(400, errorJsonResponse);

            await expect(put(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: errorJsonResponse,
                    statusCode: 400,
                    message: JSON.stringify(errorJsonResponse),
                }),
            );
        });
        it('should correctly retry and preform a put request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().put('/').reply(500, errorJsonResponse);
            createFetchMock().put('/').reply(500, errorJsonResponse);
            createFetchMock().put('/').reply(200, successJsonResponse);
            const result = await put(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('DELETE function', () => {
        it('should correctly perform a delete request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().delete('/').reply(200, successJsonResponse);

            const result = await del(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
        });
        it('should correctly fail a del request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().delete('/').reply(400, errorJsonResponse);

            await expect(del(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: errorJsonResponse,
                    statusCode: 400,
                    message: JSON.stringify(errorJsonResponse),
                }),
            );
        });
        it('should correctly retry and preform a del request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().delete('/').reply(500, errorJsonResponse);
            createFetchMock().delete('/').reply(500, errorJsonResponse);
            createFetchMock().delete('/').reply(200, successJsonResponse);

            const result = await del(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('PATCH function', () => {
        it('should correctly perform a patch request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().patch('/').reply(200, successJsonResponse);

            const result = await patch(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
        it('should correctly fail a patch request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().patch('/').reply(400, errorJsonResponse);

            await expect(patch(context, 'https://awesome.site/')).rejects.toEqual(
                expect.objectContaining({
                    error: errorJsonResponse,
                    statusCode: 400,
                    message: JSON.stringify(errorJsonResponse),
                }),
            );
        });
        it('should correctly retry and preform a patch request', async () => {
            const context = createContextMockWithFetch({
                external_cart_id: 'external_cart_id',
            });
            createFetchMock().patch('/').reply(500, errorJsonResponse);
            createFetchMock().patch('/').reply(500, errorJsonResponse);
            createFetchMock().patch('/').reply(200, successJsonResponse);

            const result = await patch(context, 'https://awesome.site/');
            expect(result.json).toEqual(successJsonResponse);
            expect(result.statusCode).toEqual(200);
        });
    });

    describe('Secret headers', () => {
        it('should add secret headers to the request', async () => {
            // Prepare
            const context = createContextMockWithFetch();
            context.env = {
                'SECRET_HEADERS_awesome.site': '[{"name": "x-firmly-auth", "value": "my-secret-auth-token"}]',
            };

            // Mock
            createFetchMock('https://awesome.site', { reqheaders: { 'x-firmly-auth': 'my-secret-auth-token' } })
                .get('/')
                .reply(200, 'body');

            // Run
            const result = await get(context, 'https://awesome.site/');

            // Assert
            expect(result.statusCode).toEqual(200);
            expect(result.body).toEqual('body');
        });
        it('should not fail if secret headers env is not a valid JSON', async () => {
            // Prepare
            const context = createContextMockWithFetch();
            context.env = {
                'SECRET_HEADERS_awesome.site': '[{malformed json}]',
            };

            // Mock
            const fetchMock = vi.spyOn(context, 'fetch').mockResolvedValue(new Response('body', { status: 200 }));

            // Run
            const result = await get(context, 'https://awesome.site/');

            // Assert
            expect(result.statusCode).toEqual(200);
            expect(result.body).toEqual('body');
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(fetchMock.mock.calls[0][1].headers['x-firmly-auth']).toBeUndefined();
        });
        it('should be explicit for a hostname, no aliasing or removing www.', async () => {
            // Prepare
            const context = createContextMockWithFetch();
            context.env = {
                'SECRET_HEADERS_www.awesome.site': '[{"name": "x-firmly-auth", "value": "my-secret-auth-token"}]',
            };

            // Mock
            const fetchMock = vi.spyOn(context, 'fetch').mockResolvedValue(new Response('body', { status: 200 }));

            // Run
            const result = await get(context, 'https://awesome.site/');

            // Assert
            expect(result.statusCode).toEqual(200);
            expect(result.body).toEqual('body');
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(fetchMock.mock.calls[0][1].headers['x-firmly-auth']).toBeUndefined();
        });

        it('should add secret headers to the request by storeConfig object from D1', async () => {
            // Prepare
            const context = createContextMockWithFetch(
                {},
                {},
                {
                    api_url: 'https://api.awesome.site',
                },
            );
            context.env = {
                'SECRET_HEADERS_api.awesome.site': '[{"name": "x-firmly-auth", "value": "my-secret-auth-token"}]',
            };
            // Mock
            createFetchMock('https://awesome.site', { reqheaders: { 'x-firmly-auth': 'my-secret-auth-token' } })
                .get('/')
                .reply(200, 'body');

            // Run
            const result = await get(context, 'https://awesome.site/');

            // Assert
            expect(result.statusCode).toEqual(200);
            expect(result.body).toEqual('body');
        });
    });

    describe('proxy rotation improvements', () => {
        // Helper to setup home proxy context with two proxies
        const setupHomeProxyContext = (storeId = 'test-merchant.com') => {
            const context = createContextMockWithProxyThroughtEnv();
            context.env.HOME_PROXY_MEADOW = 'meadow.proxy.com';
            context.env.HOME_PROXY_BELMONT = 'belmont.proxy.com';
            context.env.HOME_PROXY_KEY = 'test-key';
            context.shopConfig = { store_id: storeId };
            return context;
        };

        // Helper to create mocks for both proxies returning same error
        const setupFailingProxyMocks = (statusCode, errorMsg = 'Error') => {
            createFetchMock('https://meadow.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(statusCode, { error: errorMsg });
            createFetchMock('https://belmont.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                .post('/')
                .reply(statusCode, { error: errorMsg });
        };

        describe('shouldTryNextProxy error codes', () => {
            it.each([
                [403, 'Forbidden', 'IP whitelisting'],
                [429, 'Rate limited', 'rate limiting'],
                [500, 'Server Error', 'server errors'],
                [502, 'Bad Gateway', 'bad gateway'],
                [503, 'Service Unavailable', 'service unavailable'],
                [520, 'Unknown Error', 'Cloudflare error 520'],
                [522, 'Connection timed out', 'Cloudflare error 522'],
                [524, 'A timeout occurred', 'Cloudflare error 524'],
            ])('should rotate and exhaust proxies on %i (%s)', async (statusCode, errorMsg) => {
                const context = setupHomeProxyContext(`merchant-${statusCode}.com`);
                setupFailingProxyMocks(statusCode, errorMsg);

                await expect(
                    post(context, 'https://api.awesome.site/', {
                        useHomeProxy: true,
                        json: { test: 'data' },
                        maxRetryCount: 1,
                    }),
                ).rejects.toThrow(`All home proxies exhausted for merchant merchant-${statusCode}.com`);
            });

            it.each([
                [400, 'Bad Request'],
                [404, 'Not Found'],
                [405, 'Method Not Allowed'],
            ])('should not retry on %i (%s)', async (statusCode, errorMsg) => {
                const context = createContextMockWithFetch({ external_cart_id: 'external_cart_id' });
                createFetchMock().post('/').reply(statusCode, { error: errorMsg });

                await expect(
                    post(context, 'https://awesome.site/', {
                        json: { test: 'data' },
                        maxRetryCount: 3,
                    }),
                ).rejects.toThrow();
            });
        });

        describe('merchant sanitization', () => {
            // Helper to setup context and make failing request
            const makeMerchantContextRequest = (contextSetup) => {
                const context = createContextMockWithProxyThroughtEnv();
                context.env.HOME_PROXY_MEADOW = 'meadow.proxy.com';
                context.env.HOME_PROXY_KEY = 'test-key';
                contextSetup(context);

                createFetchMock('https://meadow.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(403, { error: 'Forbidden' });

                return post(context, 'https://api.awesome.site/', {
                    useHomeProxy: true,
                    json: { test: 'data' },
                    maxRetryCount: 1,
                });
            };

            it('should use store_id without sanitization when available', async () => {
                await expect(
                    makeMerchantContextRequest((ctx) => (ctx.shopConfig = { store_id: 'trusted-merchant.com' })),
                ).rejects.toThrow('All home proxies exhausted for merchant trusted-merchant.com');
            });

            it('should sanitize context.domain when used as fallback', async () => {
                await expect(
                    makeMerchantContextRequest((ctx) => (ctx.domain = 'malicious\ndomain.com')),
                ).rejects.toThrow('All home proxies exhausted for merchant malicious_domain.com');
            });

            it('should return unknown when neither store_id nor domain available', async () => {
                await expect(makeMerchantContextRequest(() => {})).rejects.toThrow('All home proxies exhausted for merchant unknown');
            });

            it('should return unknown when domain is not a string', async () => {
                await expect(makeMerchantContextRequest((ctx) => (ctx.domain = 12345))).rejects.toThrow(
                    'All home proxies exhausted for merchant unknown',
                );
            });

            it('should sanitize special characters to underscores', async () => {
                await expect(makeMerchantContextRequest((ctx) => (ctx.domain = '\n\n\n'))).rejects.toThrow(
                    'All home proxies exhausted for merchant ___',
                );
            });
        });

        describe('successful proxy rotation', () => {
            it('should succeed silently on first attempt', async () => {
                const context = createContextMockWithProxyThroughtEnv();
                context.env.HOME_PROXY_MEADOW = 'meadow.proxy.com';
                context.env.HOME_PROXY_KEY = 'test-key';

                createFetchMock('https://meadow.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(200, successJsonResponse);

                const result = await post(context, 'https://api.awesome.site/', {
                    useHomeProxy: true,
                    json: { test: 'data' },
                });

                expect(result.statusCode).toEqual(200);
                expect(result.json).toEqual(successJsonResponse);
            });

            it('should log retry information when proxy rotation succeeds after failures', async () => {
                const context = createContextMockWithProxyThroughtEnv();
                // Set up 5 proxies: 4 failing + 1 success to ensure multiple attempts
                context.env.HOME_PROXY_MEADOW = 'meadow.proxy.com';
                context.env.HOME_PROXY_BELMONT = 'belmont.proxy.com';
                context.env.HOME_PROXY_OAKRIDGE = 'oakridge.proxy.com';
                context.env.HOME_PROXY_LINCOLN = 'lincoln.proxy.com';
                context.env.HOME_PROXY_SUCCESS = 'success.proxy.com';
                context.env.HOME_PROXY_KEY = 'test-key';
                context.shopConfig = { store_id: 'test-merchant.com' };

                // All fail except the last one
                createFetchMock('https://meadow.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(503, { error: 'Service Unavailable' });
                createFetchMock('https://belmont.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(502, { error: 'Bad Gateway' });
                createFetchMock('https://oakridge.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(500, { error: 'Internal Server Error' });
                createFetchMock('https://lincoln.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(504, { error: 'Gateway Timeout' });
                createFetchMock('https://success.proxy.com', { reqheaders: { 'x-firmly-host': 'api.awesome.site' } })
                    .post('/')
                    .reply(200, successJsonResponse);

                const result = await post(context, 'https://api.awesome.site/', {
                    useHomeProxy: true,
                    json: { test: 'data' },
                });

                expect(result.statusCode).toEqual(200);
                expect(result.json).toEqual(successJsonResponse);
            });
        });
    });
});
