import { describe, expect, it, vi } from 'vitest';

import { encodeCookie, extractCookieValue, getCookieSLDomain, getCookieValue, extractCookies, getValueFromEncodedCookie } from '../../../clients/cookie-manager.js';

describe('Cookie Management', () => {
    describe('getCookieValue', () => {
        it('Should extract the cookie value from incoming headers', async () => {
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
        it('Should extract the cookie properly from the complete format', async () => {
            expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf; Domain=www.youngrebelz.com; Path=/')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
        });

        it('Should extract the cookie properly from the short format', async () => {
            expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
        });

        it('Should extract the cookie properly from the complete format with leading and trailing spaces', async () => {
            expect(extractCookieValue(' cart = c1-f6a3433ed72d976f011684b25d266baf ; Domain=www.youngrebelz.com; Path=/')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
        });

        it('Should extract the cookie properly from the short format with leading and trailing spaces', async () => {
            expect(extractCookieValue(' cart = c1-f6a3433ed72d976f011684b25d266baf ')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
        });

        it('Should extract the cookie properly from the short format 2', async () => {
            expect(extractCookieValue('cart')).toBeUndefined();
        });
    });

    describe('getCookieSLDomain', () => {
        it('Should extract the second level of a three level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });

        it('Should extract the second level of a four level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://sub.www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });

        it('Should extract the second level of a five level domain', async () => {
            expect(getCookieSLDomain({ request: { url: 'https://doublesub.sub.www.merchant.com/index.html' } })).toEqual('.merchant.com');
        });
    });

    describe('encodeCookie', () => {
        it('Should set the max age of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { maxAge: 3600 })).toEqual('cookieName=cookievalue; Max-Age=3600');
        });

        it('Should set the domain of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { domain: '.merchant.com' })).toEqual('cookieName=cookievalue; Domain=.merchant.com');
        });

        it('Should set the path of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { path: '/path/internal' })).toEqual('cookieName=cookievalue; Path=/path/internal');
        });

        it('Should set the same site of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { sameSite: 'Lax' })).toEqual('cookieName=cookievalue; SameSite=Lax');
        });

        it('Should throw error when same site is not valid', async () => {
            expect(() => encodeCookie('cookieName', 'cookievalue', { sameSite: 'invalid' })).toThrowError();
        });

        it('Should set the http only of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { httpOnly: true })).toEqual('cookieName=cookievalue; httpOnly');
        });

        it('Should set the secure of a cookie', async () => {
            expect(encodeCookie('cookieName', 'cookievalue', { secure: true })).toEqual('cookieName=cookievalue; Secure');
        });

        it('Should set all properties of a cookie in the correct order', async () => {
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

        it('Should properly encode the cookie value when needed', async () => {
            expect(encodeCookie('cookieName', 'cookievalue@withspecialchar')).toEqual('cookieName=cookievalue%40withspecialchar');
        });
    });

    describe('extractCookies', () => {
        it('Should extract the required cookies and return an object', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['fortenToken', 'SomeOtherCookie'];

            const result = extractCookies(cookiesString, { required: requiredCookies });

            expect(result).toEqual({ fortenToken: 'something', SomeOtherCookie: 'something' });
        });

        it('Should extract the required and optional cookies and never returns null or undefined values', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['fortenToken', 'SomeOtherCookie'];
            const optionalCookie = ['fr'];

            const result = extractCookies(cookiesString, { required: requiredCookies, optional: optionalCookie });

            expect(result).toEqual({ fortenToken: 'something', SomeOtherCookie: 'something' });
            expect(result).not.contain({ fr: null });
            expect(result).not.contain({ fr: undefined });
        });

        it('Should return the optional cookies when it was passed', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['fortenToken'];
            const optionalCookie = ['SomeOtherCookie'];

            const result = extractCookies(cookiesString, { required: requiredCookies, optional: optionalCookie });

            expect(result).toEqual({ fortenToken: 'something', SomeOtherCookie: 'something' });
        });

        it('Should extract all cookies when optional cookies contains *', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something', 'randomCookie=randomValue'];
            const requiredCookies = ['fortenToken'];
            const optionalCookie = ['*'];

            const result = extractCookies(cookiesString, { required: requiredCookies, optional: optionalCookie });

            expect(result).toEqual({ fortenToken: 'something', SomeOtherCookie: 'something', randomCookie: 'randomValue' });
        });

        it('Should call onMissingRequiredCookie when a required cookie doesnt passed', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['something'];

            const onMissingRequiredCookie = vi.fn();

            extractCookies(cookiesString, { required: requiredCookies }, { onMissingRequiredCookie });

            expect(onMissingRequiredCookie).toHaveBeenCalled();
        });

        it('Should call onMissingRequiredCookie with params', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['something', 'somethingElse'];

            const onMissingRequiredCookie = vi.fn();

            extractCookies(cookiesString, { required: requiredCookies }, { onMissingRequiredCookie });

            expect(onMissingRequiredCookie).toHaveBeenCalledWith(requiredCookies);
        });

        it('Should not throw an error when the cookies param is not provided', () => {
            const cookiesString = undefined;
            const requiredCookies = [];

            const onMissingRequiredCookie = vi.fn();

            let extractedCookies = undefined;
            expect(() => {
                extractedCookies = extractCookies(cookiesString, { required: requiredCookies }, { onMissingRequiredCookie });
            }).not.toThrow();

            expect(extractedCookies).toBeDefined();
            expect(onMissingRequiredCookie).not.toHaveBeenCalled();
        });

        it('Should not throw an error when required cookies param is not provided', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = undefined;

            const onMissingRequiredCookie = vi.fn();

            expect(() => extractCookies(cookiesString, { required: requiredCookies }, { onMissingRequiredCookie })).not.toThrowError();
        });

        it('Should throw error as default behavior when a required cookie is not passed', () => {
            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something'];
            const requiredCookies = ['something'];

            expect(() => extractCookies(cookiesString, { required: requiredCookies }))
                .throws()
                .toEqual({
                    code: 400,
                    error: 'MissingRequiredCookie',
                    description: 'Required cookie is missing to perform session transfer.',
                });
        });

        it('Should throw error if there are no cookies passed, but some cookies are required', () => {
            const requiredCookies = ['something'];

            expect(() => extractCookies(null, { required: requiredCookies }))
                .throws()
                .toEqual({
                    code: 400,
                    error: 'MissingRequiredCookie',
                    description: 'Required cookie is missing to perform session transfer.',
                });
        });

        it('Should extract cookies when value is empty', () => {
            const requiredCookieKey = 'required';
            const optionalCookieKey = 'optional';

            const cookiesString = ['fortenToken=something', 'SomeOtherCookie=something', `${requiredCookieKey}=`, `${optionalCookieKey}=`];
            const requiredCookies = [requiredCookieKey];
            const optionalCookies = [optionalCookieKey];

            const onMissingRequiredCookie = vi.fn();

            const extractedCookies = extractCookies(cookiesString, { required: requiredCookies, optional: optionalCookies }, { onMissingRequiredCookie });

            expect(onMissingRequiredCookie).not.toHaveBeenCalled();
            expect(extractedCookies[requiredCookieKey]).toBeDefined();
            expect(extractedCookies[optionalCookieKey]).toBeDefined();
        });

        it('Should extract the first cookie when there are repeated cookies', () => {
            const cookiesString = ['cookie=firstvalue', 'cookie=secondvalue'];
            const requiredCookies = ['cookie'];

            const result = extractCookies(cookiesString, { required: requiredCookies });

            expect(result).toEqual({ cookie: 'firstvalue' });
        });

        it('Should extract the cookie ignoring mismatching prefixes ', async () => {
            const cookiesString = ['cookie23=wrong', 'cookieprefixes=wrong', 'cookie=right', 'cookieend=wrong'];
            const requiredCookies = ['cookie'];

            const result = extractCookies(cookiesString, { required: requiredCookies });

            expect(result).toEqual({ cookie: 'right' });
        });

        it('Should extract the cookies and return an object with correct keys and values when there are leading or trailing spaces', () => {
            const cookiesString = [
                'cookieName=cookieValue',
                ' leadingSpaceCookieName=cookieValue',
                'trailingSpaceCookieName =cookieValue',
                'cookieName1= leadingSpaceCookieValue',
                'cookieName2=trailingSpaceCookieValue ',
                ' optionalCookieName=optionalCookieValue',
            ];
            const requiredCookies = ['cookieName', 'leadingSpaceCookieName', ' trailingSpaceCookieName', ' cookieName1', 'cookieName2 '];
            const optionalCookies = ['optionalCookieName'];

            const result = extractCookies(cookiesString, { required: requiredCookies, optional: optionalCookies });

            expect(result).toEqual({
                cookieName: 'cookieValue',
                leadingSpaceCookieName: 'cookieValue',
                trailingSpaceCookieName: 'cookieValue',
                cookieName1: 'leadingSpaceCookieValue',
                cookieName2: 'trailingSpaceCookieValue',
                optionalCookieName: 'optionalCookieValue',
            });
        });
    });

    describe('getValueFromEncodedCookie', () => {
        it.each([
            ['one cookie', 'hart=hart-cookie-value; Domain=.merchant.com', 'hart', 'hart-cookie-value'],
            [
                'many cookies',
                'hart=hart-cookie-value; Domain=.merchant.com cart=c1-f6a3433ed72d976f011684b25d266baf; Domain=www.youngrebelz.com; Path=/',
                'cart',
                'c1-f6a3433ed72d976f011684b25d266baf',
            ],
        ])('Should get the cookie value with %i in string', (_title, cookies, cookieName, cookieValue) => {
            // When
            const result = getValueFromEncodedCookie(cookies, cookieName);

            // Then
            expect(result).toEqual(cookieValue);
        });
    });
});
