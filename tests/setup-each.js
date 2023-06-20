import nock from 'nock';
import { Request, Response, Headers } from 'undici';
import fetch from 'node-fetch';
import { webcrypto } from 'crypto';

// In order to run code written for CloudFlare (Which uses Service Worker API) to run in node.js,
// it is needed to add the global fetch function.
global.fetch = fetch;
global.crypto = webcrypto;
global.Headers = Headers;
global.Request = Request;
global.Response = Response;
global.caches = {
    default: {
        match: async () => {},
        put: async () => {},
    },
};

// Make sure there is no network used during the UTs.
// UTs must be self contained
nock.disableNetConnect();

afterEach(() => {
    if (!nock.isDone()) {
        nock.cleanAll();
        throw new Error('Not all nock interceptors were used!');
    }

    nock.cleanAll();
});
