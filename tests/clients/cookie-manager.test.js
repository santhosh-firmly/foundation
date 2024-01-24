import { extractCookieValue } from '../../clients/cookie-manager';

describe('Cookie Management', () => {
    it.concurrent('Should extract the cookie properly from the complete format', async () => {
        expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf; Domain=www.youngrebelz.com; Path=/')).toEqual(
            'c1-f6a3433ed72d976f011684b25d266baf',
        );
    });
    it.concurrent('Should extract the cookie properly from the short format', async () => {
        expect(extractCookieValue('cart=c1-f6a3433ed72d976f011684b25d266baf')).toEqual('c1-f6a3433ed72d976f011684b25d266baf');
    });
});
