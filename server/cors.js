import { formatResponse } from '../platforms/cloudflare/router.js';

const allowedHeaders = 'origin, x-requested-with, x-firmly-authorization, x-firmly-app-id, authorization, content-type';
const exposedHeaders = 'cf-ray, x-firmly-version, x-firmly-cache, x-firmly-instance, x-firmly-count';

/**
 * This variable stores information of CORS configuration per path. This way, different APIs with the same path
 * will have their information merged together.
 */
const corsInfo = {};

function processRequest(isAllowedFunc) {
    return (context, route) => {
        const allowed = isAllowedFunc(context.req);
        if (allowed && context.req.headers.origin) {
            const paths = route.paths || [route.path];
            context.res.headers['Access-Control-Allow-Origin'] = context.req.headers.origin;
            context.res.headers['Access-Control-Allow-Methods'] = [...corsInfo[paths[0]].methods].join(', ');
            context.res.headers['Access-Control-Allow-Headers'] = allowedHeaders;
            context.res.headers['Access-Control-Allow-Credentials'] = 'true';
            context.res.headers['Access-Control-Expose-Headers'] = exposedHeaders;
            context.res.headers.Vary = 'Origin, Accept-Encoding';
        }
    };
}

function registerOptionsRequest(isAllowedFunc) {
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
                    context.res.headers['Access-Control-Allow-Headers'] = allowedHeaders;
                    context.res.headers['Access-Control-Allow-Credentials'] = 'true';
                    context.res.headers['Access-Control-Expose-Headers'] = exposedHeaders;
                    context.res.headers.Vary = 'Origin, Accept-Encoding';
                } else {
                    context.res = {
                        headers: new Headers(),
                        status: 403,
                    };
                }

                return formatResponse(context);
            });
        }
    };
}

export function allowAllDomains() {
    const isAllowedFunc = () => true;
    return {
        register: registerOptionsRequest(isAllowedFunc),
        process: processRequest(isAllowedFunc),
    };
}

export function allowDomains(urlListPatterns) {
    const isAllowedFunc = function isAllowed(request) {
        /**
         * request.headers is a Proxy object, so we need to access it using request.headers.get
         * But sometimes it is not a Proxy object, so we need to access it using request.headers.origin (why?)
         */
        return urlListPatterns.some((u) => u.test(request.headers?.get?.('origin') || request.headers?.origin));
    };
    return {
        register: registerOptionsRequest(isAllowedFunc),
        process: processRequest(isAllowedFunc),
    };
}
