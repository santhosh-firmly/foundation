export default async function handleRequest(request, env, ctx, RouterClass) {
    try {
        globalThis.process = globalThis.process || { env: {} };
        Object.assign(process.env, env);
        const router = new RouterClass({}, env, ctx);
        await router.init();
        return await router.handle(request);
    } catch (err) {
        let body;
        if (err instanceof Error) {
            body = JSON.stringify(err, Object.getOwnPropertyNames(err));
        } else {
            body = JSON.stringify(err);
        }
        return new Response(body, { status: err.code || 500, headers: { 'content-type': 'application/json;charset=UTF-8' } });
    }
}
