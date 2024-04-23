import { describe, expect, it } from 'vitest';
import { updateCookies } from '../../../managers/cookie-manager.js';

describe('Cookie Manager', () => {
    describe('updateCookies', () => {
        it('Should allow subdomain to write cookies on domain jar', async () => {
            const jar = {};
            const resp = new Response('{}', {
                status: 404,
                headers: {
                    'set-cookie':
                        '_test=test; Domain=.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });

            updateCookies(jar, resp, 'api.mydomain.com');

            expect(jar).toEqual({
                'mydomain.com': {
                    _test: 'test; Domain=.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });
        });
        it('Should allow subdomain www. to write cookies on domain jar', async () => {
            const jar = {};
            const resp = new Response('{}', {
                status: 404,
                headers: {
                    'set-cookie':
                        '_test=test; Domain=.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });

            updateCookies(jar, resp, 'www.mydomain.com');

            expect(jar).toEqual({
                'mydomain.com': {
                    _test: 'test; Domain=.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });
        });
        it('Should not allow domain to write cookies on subdomain jar', async () => {
            const jar = {};
            const resp = new Response('{}', {
                status: 404,
                headers: {
                    'set-cookie':
                        '_test=test; Domain=api.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });

            updateCookies(jar, resp, 'mydomain.com');
            expect(jar).toEqual({});
        });
        it('Should not allow domain to write cookies on subdomain jar with www on the midle of path', async () => {
            const jar = {};
            const resp = new Response('{}', {
                status: 404,
                headers: {
                    'set-cookie':
                        '_test=test; Domain=api.mydomain.com; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });

            updateCookies(jar, resp, 'mydomain.com');
            expect(jar).toEqual({});
        });
        it('Should fallback to the request domain if domain is not provided on set-cookie header', async () => {
            const jar = {};
            const resp = new Response('{}', {
                status: 404,
                headers: {
                    'set-cookie': '_test=test; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });

            updateCookies(jar, resp, 'mydomain.com');
            expect(jar).toEqual({
                'mydomain.com': {
                    _test: 'test; Path=/; Expires=Sat, 14 Dec 2024 13:00:45 GMT; Max-Age=31536000; Secure',
                },
            });
        });
    });
});
