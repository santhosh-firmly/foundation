/* eslint-disable no-restricted-syntax */
import { Router as IttyRouter } from 'itty-router';
import _ from 'lodash';
import BaseObject from '../base-object.js';
import AuthChecker from '../auth/auth-checker.js';
import Errors from '../errors.json' assert { type: 'json' };
import Metrics from '../utils/metrics.js';

const scope = 'Router';

export default class Router extends BaseObject {
    constructor(config, env, context) {
        super(config, env, context);
        this.router = IttyRouter();
    }

    async _parseRequestBody(request) {
        try {
            const { headers } = request;
            const contentType = headers.get('content-type') || '';

            if (contentType.startsWith('application/json')) {
                return await request.json();
            }

            if (contentType.startsWith('application/text')) {
                return await request.text();
            }

            if (contentType.startsWith('text/html')) {
                return await request.text();
            }

            if (contentType.includes('form')) {
                const formData = await request.formData();
                /* eslint-disable no-param-reassign */
                return formData.entries().reduce((body, [key, value]) => {
                    body[key] = value;
                    return body;
                }, {});
                /* eslint-enable no-param-reassign */
            }

            // Perhaps some other type of data was submitted in the form
            // like an image, or some other binary data.
            // TODO: Throw unsupported content type error.
            return await request.text();
        } catch (e) {
            throw {
                code: 422,
                error: 'InvalidInputBody',
                description: 'The body is not processable',
            };
        }
    }


    async _formatResponse({ res }) {
        let body;
        let headers;
        if (typeof res.body === 'object') {
            body = JSON.stringify(res.body);
            headers = { 'content-type': 'application/json;charset=UTF-8', ...res.headers };
        } else {
            body = res.body;
            headers = res.headers;
        }

        return new Response(body, { status: res.status, headers });
    }

    async _createContext(request) {
        return {
            req: {
                body: await this._parseRequestBody(request),
                params: request.params || {},
                query: request.query || {},
            },
            res: {},
            headers: Object.fromEntries(request.headers),
            debug: console.log,
            info: console.log,
            warn: console.log,
            error: console.error,
        }
    };

    async _authCheck(route) {
        // This can be made extensible later
        if (route.auth && _.first(route.auth)) {
            // Only supporting one single auth methods right now.
            // Will extend to support failover and others later.
            await AuthChecker.auth(_.first(route.auth), this.context);
        }
    }

    _validateSchema(joiSchema, value, errorType, errorDescription = errorType) {
        const result = joiSchema.validate(value);
        if (result.error) {
            throw {
                code: 400,
                error: errorType,
                description: errorDescription,
                details: result.error,
            };
        }

        return result.value;
    }

    _validateOutputSchema(joiSchema, value, errorType, errorDescription = errorType) {
        const result = joiSchema.validate(value);
        if (result.error) {
            this.error(scope, '_validateOutputSchema', {
                message: 'API response schema error',
                error: errorType,
                description: errorDescription,
                details: result.error.details,
            });
            // TODO: After cleaning all schema errors. Enable the following line.
            // throw Errors.Unexpected;
        }

        return result.value;
    }

    _validateInput(route) {
        if (route.schema?.input) {
            const { req } = this.context;
            const schema = route.schema.input;
            if (req) {
                const { params, query, body } = req;
                if (schema.params) {
                    req.params = this._validateSchema(schema.params, params, 'InvalidInputParams');
                }
                if (schema.query) {
                    req.query = this._validateSchema(schema.query, query, 'InvalidInputQuery');
                }
                if (schema.body) {
                    req.body = this._validateSchema(schema.body.required(), body, 'InvalidInputBody');
                }
            }
        }
    }

    _validateOutput(route, returnValue) {
        if (route.schema?.output) {
            const { res } = this.context;
            const schema = route.schema.output;
            if (returnValue && schema.body) {
                this._validateSchema(schema.body, returnValue, 'InvalidReturnValue');
            }
            if (res && !(res.status < 200 || res.status >= 300)) {
                const { body } = res;
                if (schema.body) {
                    res.body = this._validateOutputSchema(schema.body.required(), body, 'InvalidOutputBody');
                }
            }
        }
    }

    async _preHooks(route) {
        await this._authCheck(route);
        this._validateInput(route);
    }

    _postHooks(route, returnValue) {
        this._validateOutput(route, returnValue);
    }

    registerRoutes(routes) {
        const me = this;
        // eslint-disable no-restricted-syntax
        for (const route of routes) {
            for (const verb of route.methods) {
                const method = verb.toLowerCase();
                me.router[method](route.path, async (request, env, context) => {
                    await Metrics.getInstance().wrapIncomingHttpRequest(context, async () => {
                        try {
                            me.context = await me._createContext(request);
                            await me._preHooks(route);
                            const returnValue = await route.handler(me.context.req.body);
                            me.replySuccess(null, returnValue);
                            me._postHooks(route, returnValue);
                        } catch (e) {
                            console.error(e);
                            // If it is not one of our  wrapped  exceptions, replace with the generic 500.
                            if (!(e.error && e.description && e.code)) {
                                me.error(scope, 'registerRoutes', e.toString());
                                // eslint-disable-next-line no-ex-assign
                                e = Errors.Unexpected;
                            }
                            if (this.context?.res) {
                                this.context.res = {
                                    body: e,
                                    status: e.code,
                                };
                            } else {
                                throw e;
                            }
                        }
                    });
                });
            }
        }
        // eslint-enable no-restricted-syntax

        // this.router.get('/info', async (request, env, context) => {
        //     const htmlStyle = 'body{padding:6em; font-family: sans-serif;} h1{color:#f6821f;}';
        //     let htmlContent = '';

        //     htmlContent += `<p> Colo: ${request.cf.colo}</p>`;
        //     htmlContent += `<p> Country: ${request.cf.country}</p>`;
        //     htmlContent += `<p> City: ${request.cf.city}</p>`;
        //     htmlContent += `<p> Continent: ${request.cf.continent}</p>`;
        //     htmlContent += `<p> Latitude: ${request.cf.latitude}</p>`;
        //     htmlContent += `<p> Longitude: ${request.cf.longitude}</p>`;
        //     htmlContent += `<p> PostalCode: ${request.cf.postalCode}</p>`;
        //     htmlContent += `<p> MetroCode: ${request.cf.metroCode}</p>`;
        //     htmlContent += `<p> Region: ${request.cf.region}</p>`;
        //     htmlContent += `<p> RegionCode: ${request.cf.regionCode}</p>`;
        //     htmlContent += `<p> Timezone: ${request.cf.timezone}</p>`;
        //     htmlContent += `<p> Organization: ${request.cf.asOrganization}</p>`;
        //     htmlContent += `<p> TLS Version: ${request.cf.tlsVersion}</p>`;
        //     htmlContent += `<p> TLS Cipher: ${request.cf.tlsCipher}</p>`;

        //     const html = `<!DOCTYPE html>
        //     <head>
        //         <title> Geolocation: Hello World </title>
        //         <style> ${htmlStyle} </style>
        //     </head>
        //     <body>
        //         <h1>Geolocation: Hello World!</h1>
        //         <p>You now have access to geolocation data about where your user is visiting from.</p>
        //         ${htmlContent}
        //     </body>`;

        //     context.res = {
        //         status: 200,
        //         body: html,
        //         headers: {
        //             'content-type': 'text/html;charset=UTF-8',
        //         }
        //     };
        // });

        this.router.all('*', (request, env, context) => {
            context.res = {
                status: 404,
                body: {
                    code: 404,
                    error: 'NotFound',
                    description: 'This route was not found in this server.',
                },
            };
        });
    }

    async handle(request) {
        await this.router.handle(request, this.env, this.context);
        return this._formatResponse(this.context);
    }
}
