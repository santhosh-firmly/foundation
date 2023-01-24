import { get } from '../../../clients/http-client.js';
import { InvalidInputBody } from '../../../errors.js';
import { parseRequestBody } from '../../../platforms/cloudflare/router.js';

let request;
describe('parseRequestBody', () => {
    beforeEach(() => {
        request = {
            headers: {},
            async json() {
                return { response: 'json' };
            },
            async text() {
                return 'text';
            },
            async formData() {
                const form = new FormData();
                form.append('key', 'value');
                return form;
            },
        };
    });
    it('should return null if contentLength is not available', async () => {
        request.headers.get = () => undefined;
        expect(await parseRequestBody(request)).toEqual(null);
    });
    it('should return json if content type is application/json', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : 'application/json');
        expect(await parseRequestBody(request)).toEqual({ response: 'json' });
    });
    it('should return text if content type is application/text', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : 'application/text');
        expect(await parseRequestBody(request)).toEqual('text');
    });
    it('should return text if content type starts wih text/html', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : 'text/html');
        expect(await parseRequestBody(request)).toEqual('text');
    });
    it('should return form body if content type starts has form', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : '***form***');
        expect(await parseRequestBody(request)).toEqual({ key: 'value' });
    });
    it('should return text if content type is something else', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : '***something***');
        expect(await parseRequestBody(request)).toEqual('text');
    });
    it('should return an firmly error if input body is invalid or unexpected', async () => {
        request.headers.get = (string) => (string === 'content-length' ? 100 : '***form***');
        request.formData = [1, 2, 3];
        await expect(parseRequestBody(request)).rejects.toEqual(InvalidInputBody);
    });
});
