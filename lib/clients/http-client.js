/**
 *  HttpClient for all relative clients (rest, soap, graphql, etc.).
 *  This class will have the basics required by any http clients including agent support if needed.
 */
import { SocksProxyAgent } from 'socks-proxy-agent';
import got from 'got';
import _ from 'lodash';
import tough from 'tough-cookie';
import Metrics from '../utils/metrics.js';

const socksProxy = process.env.SOCKS5;

export default class HttpClient {
    /**
     * Constructor
     *
     * @param {object} config
     * @param {object} env
     * @param {object} context
     * @param {object} options Optionally provided to override the default client
     *                         behavior. With this it is possible to set base url,
     *                         cookie handler, headers, etc.
     */
    constructor(config, env, context, options = {}) {
        this.config = config;
        this.env = env;
        this.context = context;

        this.metrics = Metrics.getInstance();
        this.client = got.extend({
            ...options,
            headers: {
                'User-Agent': 'Firmly Engine v1.0',
            },
        });

        if (socksProxy) {
            this.client = this.client.extend({
                agent: {
                    https: new SocksProxyAgent(`socks5://${socksProxy}`),
                },
            });
        }
    }

    withCookies(cookies) {
        if (cookies && (typeof cookies === 'string' || typeof cookies === 'object')) {
            this.cookieJar = tough.CookieJar.fromJSON(cookies);
        } else {
            this.cookieJar = new tough.CookieJar();
        }

        return this.cookieJar;
    }

    exportCookies() {
        if (this.cookieJar) {
            return this.cookieJar.toJSON();
        }

        return null;
    }

    getCookieAsString(domain, cookieName) {
        if (!cookieName) {
            throw new Error('No cookie name specified.');
        }

        if (this.cookieJar) {
            const cookie = this.cookieJar.getCookiesSync(domain).find((e) => e.key === cookieName);

            if (cookie) {
                return cookie.toString();
            }
        }

        return null;
    }

    /**
     * This function reports metrics to the metrics strategy.
     * If the start time or duration are null or undefined,
     * no metrics are reported.
     *
     * @param {object} type Metric identifier for later statistical analysis
     * @param {object} start Milliseconds since epoch when the current duration started.
     * @param {object} duration The duration of this metric
     */
    async _reportDuration(type, start, duration) {
        if (start && !(_.isNull(duration) || _.isUndefined(duration))) {
            this.metrics.reportDuration(this.context, type, start, duration);
        }
    }

    /**
     * This function reports metrics from got HTTP client.
     *
     * @param {object} timings Got HTTP client timings information.
     */
    async _reportTimings(timings) {
        /*
            The object contains the following properties:
            - `start` - Time when the request started.
            - `socket` - Time when a socket was assigned to the request.
            - `lookup` - Time when the DNS lookup finished.
            - `connect` - Time when the socket successfully connected.
            - `secureConnect` - Time when the socket securely connected.
            - `upload` - Time when the request finished uploading.
            - `response` - Time when the request fired `response` event.
            - `end` - Time when the response fired `end` event.
            - `error` - Time when the request fired `error` event.
            - `abort` - Time when the request fired `abort` event.
            - `phases`
                - `wait` - `timings.socket - timings.start`
                - `dns` - `timings.lookup - timings.socket`
                - `tcp` - `timings.connect - timings.lookup`
                - `tls` - `timings.secureConnect - timings.connect`
                - `request` - `timings.upload - (timings.secureConnect || timings.connect)`
                - `firstByte` - `timings.response - timings.upload`
                - `download` - `timings.end - timings.response`
                - `total` - `(timings.end || timings.error || timings.abort) - timings.start`
            If something has not been measured yet, it will be `undefined`.
            __Note__: The time is a `number` representing the milliseconds elapsed since the UNIX epoch.
        */

        this._reportDuration('WaitingSocket', timings.start, timings.phases.wait);
        this._reportDuration('DNSLookup', timings.socket, timings.phases.dns);
        this._reportDuration('TCPConnection', timings.lookup, timings.phases.tcp);
        this._reportDuration('TLSHandshake', timings.connect, timings.phases.tls);
        this._reportDuration('RequestSent', timings.secureConnect, timings.phases.request);
        this._reportDuration('ResponseStart', timings.upload, timings.phases.firstByte);
        this._reportDuration('ResponseEnd', timings.response, timings.phases.download);
    }

    /**
     * HTTP client main function. This function will:
     * - Execute the HTTP request itself.
     * - Report metrics on the timing for each of the steps of the request.
     * - Handle Layer 4 or lower errors.
     * - Handle retry strategy for connection errors.
     * - Convert the response to JSON when they are XML or application/json. (TODO XML)
     *
     * @param {string} url The URL for the request itself.
     * @param {object} options Property bag to assign URL, cookies, headers, method, etc.
     * @param {string} method Optionally provided HTTP method/verb.
     */
    // eslint-disable-next-line default-param-last
    async execute(url, options = {}, method = 'GET') {
        let internalOptions = options;
        if (typeof url === 'object') {
            internalOptions = url;
        } else {
            internalOptions.url = url;
            internalOptions.method = options.method || method;
        }
        internalOptions.cookieJar = this.cookieJar;

        // TODO: Add request and response storage for
        // debugging and audit purposes in resolving
        // disputes with partners.

        let timings;
        try {
            const resp = await this.client(internalOptions);
            timings = resp.timings;

            // TODO: If the response is XML, take the opportunity to
            // convert to JSON to be nice to the caller. ;)
            if ((resp.headers['content-type'] || '').startsWith('application/json')) {
                resp.json = JSON.parse(resp.body);
            }

            return resp;
        } catch (e) {
            timings = e.timings;
            if (e.response) {
                const resp = e.response;
                if ((resp.headers['content-type'] || '').startsWith('application/json')) {
                    resp.json = JSON.parse(resp.body);
                }
                throw _.pick(resp, ['statusCode', 'body', 'json']);
            }

            throw e;
        } finally {
            this._reportTimings(timings);
        }
    }

    async put(url, options) {
        return this.execute(url, options, 'PUT');
    }

    async post(url, options) {
        return this.execute(url, options, 'POST');
    }

    async get(url, options) {
        return this.execute(url, options, 'GET');
    }

    async patch(url, options) {
        return this.execute(url, options, 'PATCH');
    }

    async delete(url, options) {
        return this.execute(url, options, 'DELETE');
    }

    async options(url, options) {
        return this.execute(url, options, 'OPTIONS');
    }
}
