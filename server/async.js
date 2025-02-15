import { accessData } from '../data-management/data-accessor.js';
import { ErrorBadRequest, ErrorInvalidAppId, ErrorUnexpected } from '../errors.js';
import { getLogger } from '../utils/log.js';

async function validateIfAsyncIsAllowed(context, route) {
    if (!route.allowAsync) {
        throw ErrorBadRequest.extend({
            description: 'Async requests are not allowed for this route',
        });
    }

    // Async requests must be authenticated in the context of a device authentication
    if (!context.authInfo?.deviceid) {
        throw ErrorBadRequest.extend({
            description: 'Async requests must be authenticated in the context of a device authentication',
        });
    }

    // Async requests must executed in a service that has a binding to the transaction_session DO.
    // This is used to post the response back to the client as a webhook.
    if (!context.env?.transaction_session) {
        getLogger('AsyncWrapper').error('ALERT - Transaction sessions are not configured for this service.');
        throw ErrorUnexpected;
    }

    // The partner must have a webhook configured
    const appIdInfo = await accessData(context, 'app_identifiers', context.authInfo.appid);
    if (!appIdInfo) {
        throw ErrorInvalidAppId;
    }

    if (!appIdInfo.async_callback?.default_url) {
        throw ErrorBadRequest.extend({
            description: 'No Webhook URL configured for this AppId',
        });
    }
}

export async function asyncWrapper(context, route, executeRequestCb, handleErrorCb) {
    if (context.req?.headers?.['x-firmly-async']?.toLowerCase() === 'true') {
        await validateIfAsyncIsAllowed(context, route);

        const transactionId = `${context.authInfo.deviceid}-${context.req.headers['cf-ray']}`;

        // As a first test, we will create the DO using the appid.
        // This will give us a single DO for all the async requests for this appid.
        // Possible improvements for performance:
        // - Create the DO using the deviceid. This will give us a single DO for all
        //   the async requests for this deviceid. This must be
        //   pre-started by browser session since the first instance takes longer time.
        // - Create a "shard" DO per Colo. This will give us around 80 DOs in the US.
        const doId = await context.env.transaction_session.idFromName(context.authInfo.appid);
        const transactionSession = await context.env.transaction_session.get(doId);

        await transactionSession.createTransaction(transactionId, route.name, {
            url: context.req.url,
            app_id: context.authInfo.appid,
            device_id: context.authInfo.deviceid,
            correlation_id: context.req.headers['x-firmly-correlation-id'] || undefined,
        });

        context.async = true;
        context.tracer?.addData?.({
            transaction_id: transactionId,
            async: true,
        });

        context.ctx.waitUntil(async () => {
            try {
                const response = await executeRequestCb();
                await transactionSession.updateTransactionSuccess(transactionId, response);
            } catch (e) {
                await transactionSession.updateTransactionError(transactionId, await handleErrorCb(e));
            }
        });

        return new Response(
            JSON.stringify({
                transaction_id: transactionId,
            }),
            {
                headers: {
                    'Content-Type': 'application/json',
                },
            },
        );
    }

    return executeRequestCb();
}

