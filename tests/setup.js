import { Request, Response, fetch } from 'undici';
import nock from 'nock';

// In order to run code written for CloudFlare (Which uses Service Worker API) to run in node.js,
// it is needed to add the global fetch function.
export default async () => {
    global.fetch = fetch;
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
};
