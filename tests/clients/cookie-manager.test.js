import { expect } from '@jest/globals';
import { encodeCookie, extractCookieValue, getCookieSLDomain, getCookieValue } from '../../clients/cookie-manager.js';

describe('Cookie Management', () => {
    describe('getCookieValue', () => {
        it.concurrent('Should extract the cookie value from incoming headers', async () => {
            const context = {
                request: {
                    headers: new Headers({
                        cookie: 'cookie1=value1; cookie2=value2;',
                    }),
                },
            };
            expect(getCookieValue(context, 'cookie2')).toEqual('value2');
        });
    });

    describe('extractCookieValue', () => {
        it.concurrent('Should extract the cookie properly from the complete format', async () => {
            expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf; Domain=www.youngrebelz.com; Path=/')).toEqual(
                'c1-f6a3433ed72d976f011684b25d266baf',
            );
        });

        it.concurrent('Should extract the cookie properly from the short format', async () => {
            expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
        });

        it.concurrent('Should extract the cookie properly from the short format 2', async () => {
            expect(extractCookieValue('cart')).toBeUndefined();
        });
    });

    describe('getCookieSLDomain', () => {
        it.concurrent('Should extract the second level of a three level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });

        it.concurrent('Should extract the second level of a four level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://sub.www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });

        it.concurrent('Should extract the second level of a five level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://doublesub.sub.www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });
    });

    describe('encodeCookie', () => {
        it.concurrent('Should set the max age of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { maxAge: 3600 })).toEqual('cookieName=cookievalue; Max-Age=3600');
        });

        it.concurrent('Should set the domain of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { domain: '.merchant.com' })).toEqual(
                'cookieName=cookievalue; Domain=.merchant.com',
            );
        });

        it.concurrent('Should set the path of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { path: '/path/internal' })).toEqual(
                'cookieName=cookievalue; Path=/path/internal',
            );
        });

        it.concurrent('Should set the same site of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { sameSite: 'Lax' })).toEqual('cookieName=cookievalue; SameSite=Lax');
        });

        it.concurrent('Should throw error when same site is not valid', async () => {
            expect(() => encodeCookie('cookieName', 'cookievalue', { sameSite: 'invalid' })).toThrowError();
        });

        it.concurrent('Should set the http only of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { httpOnly: true })).toEqual('cookieName=cookievalue; httpOnly');
        });

        it.concurrent('Should set the secure of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { secure: true })).toEqual('cookieName=cookievalue; Secure');
        });

        it.concurrent('Should set all properties of a cookie in the correct order', async () => {
            expect(
                encodeCookie('cookieName', 'cookievalue', {
                    maxAge: 3600,

                    domain: '.merchant.com',
                    path: '/path/internal',
                    sameSite: 'Lax',
                    httpOnly: true,
                    secure: true,
                }),
            ).toEqual('cookieName=cookievalue; Max-Age=3600; Domain=.merchant.com; Path=/path/internal; SameSite=Lax; httpOnly; Secure');
        });

        it.concurrent('Should properly encode the cookie value when needed', async () => {
            expect(encodeCookie('cookieName', 'cookievalue@withspecialchar')).toEqual('cookieName=cookievalue%40withspecialchar');
        });
    });
});
