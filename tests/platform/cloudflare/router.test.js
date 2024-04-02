import { ErrorInvalidInputBody } from '../../../errors.js';
import util from 'node:util';
import { createContext, parseRequestBody } from '../../../platforms/cloudflare/router.js';

class RequestBuilder {
    withMethod(method) {
        this.method = method;
        return this;
    }

    withBody(body, contentType) {
        this.body = body;
        this.headers = this.headers || {};
        this.headers['content-type'] = contentType;
        return this;
    }

    withTextBody(body) {
        return this.withBody(body, 'application/text');
    }

    withJsonBody(body) {
        return this.withBody(JSON.stringify(body), 'application/json');
    }

    withHtmlBody(body) {
        return this.withBody(body, 'text/html');
    }

    withXmlBody(body) {
        return this.withBody(body, 'text/xml');
    }

    withFormData(keyValue) {
        const body = Object.entries(keyValue)
            .map(([key, value]) => `${key}=${value}`)
            .join('&');
        return this.withBody(body, 'application/x-www-form-urlencoded');
    }

    withHeaders(headers) {
        this.headers = headers;
        return this;
    }

    withContentLength() {
        this.headers = this.headers || {};
        this.headers['content-length'] = this.body.length;
        return this;
    }

    build() {
        return new Request('https://not.exists.io/', {
            method: this.method || 'GET',
            body: this.body,
            headers: this.headers,
        });
    }
}

describe('parseRequestBody', () => {
    it.concurrent('should return null if contentLength is not available', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('myTextBody').build();

        expect(await parseRequestBody(req)).toEqual(null);
    });

    it.concurrent('should return json if content type is application/json', async () => {
        const req = new RequestBuilder().withMethod('POST').withJsonBody({ response: 'json' }).withContentLength().build();

        expect(await parseRequestBody(req)).toEqual({ response: 'json' });
    });

    it.concurrent('should return text if content type is application/text', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('text').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('text');
    });

    it.concurrent('should return text if content type starts wih text/html', async () => {
        const req = new RequestBuilder().withMethod('POST').withHtmlBody('<html></html>').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('<html></html>');
    });

    it.concurrent('should return form body if content type starts has form', async () => {
        const req = new RequestBuilder().withMethod('POST').withFormData({ key: 'value' }).withContentLength().build();

        expect(await parseRequestBody(req)).toEqual({ key: 'value' });
    });

    it.concurrent('should return text if content type is something else', async () => {
        const req = new RequestBuilder().withMethod('POST').withXmlBody('<xml></xml>').withContentLength().build();

        expect(await parseRequestBody(req)).toEqual('<xml></xml>');
    });

    it.concurrent('should return an firmly error if input body is invalid or unexpected', async () => {
        let req = new RequestBuilder().withMethod('POST').withJsonBody({ key: 'value' });

        req.body = 'noforminformation';

        req = req.withContentLength().build();

        await expect(parseRequestBody(req)).rejects.toEqual(ErrorInvalidInputBody);
    });

    it.concurrent('should ignore the body if the HTTP method does not allow it', async () => {
        const req = new RequestBuilder().withMethod('OPTIONS').withJsonBody('{"object":"value"}').withContentLength().build();

        expect(await parseRequestBody(req)).toBeNull();
    });

    it.concurrent('should return as text if there is no content type header', async () => {
        const req = new RequestBuilder().withMethod('POST').withTextBody('myTextBody').withContentLength().build();

        req.headers.delete('content-type');
        expect(await parseRequestBody(req)).toBe('myTextBody');
    });
});

describe('createContext', () => {
    it.concurrent('Should correctly add the tracer fetch to the context', async () => {
        const tracerFetch = () => {};

        const request = {
            tracer: {
                fetch: tracerFetch,
            },
        };
        const context = await createContext(request, {}, {});

        expect(context.fetch).toEqual(expect.any(Function));
        expect(util.format(context.fetch)).toEqual('[Function: bound tracerFetch]');
    });

    it.concurrent('Should decode parameters in the URL', async () => {
        const request = {
            params: {
                domain: 'www.merchant.com',
                sku: 'Some%20Product%20With%20Spaces',
            },
        };
        const context = await createContext(request, {}, {});

        expect(context.request.params.domain).toEqual('www.merchant.com');
        expect(context.request.params.sku).toEqual('Some Product With Spaces');
    });

    it.concurrent('Should succeed with no request object', async () => {
        const context = await createContext(null, {}, {});
    });
});
