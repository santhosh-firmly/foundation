import { formatResponse } from '../platforms/cloudflare/router.js';

const allowedHeaders = 'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, x-firmly-trace-properties, authorization, content-type, x-firmly-host';
const exposedHeaders = 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count';

/**
 * This variable stores information of CORS configuration per path. This way, different APIs with the same path
 * will have their information merged together.
 */
const corsInfo = {};

function processRequest(isAllowedFunc, { allowHeaders, exposeHeaders } = {}) {
    return (context, route) => {
        const allowed = isAllowedFunc(context.req);
        if (allowed && context.req.headers.origin) {
            const paths = route.paths || [route.path];
            context.res.headers['Access-Control-Allow-Origin'] = context.req.headers.origin;
            context.res.headers['Access-Control-Allow-Methods'] = [...corsInfo[paths[0]].methods].join(', ');
            context.res.headers['Access-Control-Allow-Headers'] = [allowedHeaders, allowHeaders].filter(Boolean).join(', ');
            context.res.headers['Access-Control-Allow-Credentials'] = 'true';
            context.res.headers['Access-Control-Expose-Headers'] = [exposedHeaders, exposeHeaders].filter(Boolean).join(', ');
            context.res.headers.Vary = 'Origin, Accept-Encoding';
        }
    };
}

function registerOptionsRequest(isAllowedFunc, { allowHeaders, exposeHeaders } = {}) {
    return (router, route) => {
        const paths = route.paths || [route.path];
        for (const path of paths) {
            corsInfo[path] = corsInfo[path] || { methods: new Set() };
            corsInfo[path].methods = new Set([...route.methods, ...corsInfo[path].methods]);

            router.options(path, (request) => {
                const allowed = isAllowedFunc(request);
                const context = {};
                if (allowed) {
                    context.res = context.res || { headers: {} };
                    context.res.status = 204;
                    context.res.headers['Access-Control-Allow-Origin'] = request.headers.get('origin');
                    context.res.headers['Access-Control-Allow-Methods'] = [...corsInfo[path].methods].join(', ');
                    context.res.headers['Access-Control-Allow-Headers'] = [allowedHeaders, allowHeaders].filter(Boolean).join(', ');
                    context.res.headers['Access-Control-Allow-Credentials'] = 'true';
                    context.res.headers['Access-Control-Expose-Headers'] = [exposedHeaders, exposeHeaders].filter(Boolean).join(', ');
                    context.res.headers.Vary = 'Origin, Accept-Encoding';
                } else {
                    context.res = {
                        status: 403,
                    };
                }

                return formatResponse(context);
            });
        }
    };
}

export function allowAllDomains(options = {}) {
    const isAllowedFunc = () => true;
    return {
        register: registerOptionsRequest(isAllowedFunc, options),
        process: processRequest(isAllowedFunc, options),
    };
}

export function allowDomains(options = {}) {
    const isAllowedFunc = (request) => options.urlListPatterns.some((u) => u.test(request.headers.get('origin')));
    return {
        register: registerOptionsRequest(isAllowedFunc, options),
        process: processRequest(isAllowedFunc, options),
    };
}
