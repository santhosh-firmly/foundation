import { describe, it, expect, vi, beforeEach } from 'vitest';

import teamsCompleteMessage from './data/teams-complete-message.json';
import teamsIncompleteMessage from './data/teams-incomplete-message.json';

vi.mock('../../../clients/http-client.js', async (importOriginal) => ({
    ...(await importOriginal()),
}));

vi.mock('../../../utils/log.js', async (importOriginal) => ({
    ...(await importOriginal()),
}));

beforeEach(() => {
    vi.resetModules();
});

describe('teams', () => {
    describe('postAlertToTeams', () => {
        it('Should post alert to Teams if information is correct', async () => {
            const httpClientMock = await import('../../../clients/http-client.js');
            httpClientMock.post = vi.fn();

            const context = {
                appName: 'store-service',
                appVersion: '1.0.128',
                route: {
                    name: 'get-cart',
                },
                request: {
                    cf: {
                        city: 'New York',
                        regionCode: 'NY',
                        country: 'US',
                        colo: 'ORD',
                    },
                },
                req: {
                    params: {
                        domain: 'firmlyai.myshopify.com',
                    },
                    headers: {
                        'CF-Connecting-IP': '169.254.115.92',
                        'User-Agent': 'PostmanRuntime/7.29.2',
                    },
                },
                res: {
                    status: 500,
                },
                env: {
                    FIRMLY_ENV: 'dev',
                    TEAMS_URL: 'www.teams.com',
                    HONEYCOMB_DATASET: 'requests-dev',
                },
                authInfo: {
                    deviceid: 'device_id',
                    sub: 'partner',
                },
                tracer: {
                    getTraceId: () => 'trace_id',
                },
            };

            const error = {
                message: 'test',
                stack: 'Error: test\nat execute (/Users/lucascarvalho/firmly/store-service-edge/src/routes/cart/add-line-item.js:14:59)\nat Object.executeOnAdapter (/Users/lucascarvalho/firmly/store-service-edge/src/service/adapter-monolithic-strategy.js:42:26)\nat apiFactoryWrapper (/Users/lucascarvalho/firmly/store-service-edge/src/service/store-service.js:28:16)\nat /Users/lucascarvalho/firmly/foundation-edge/server/router.js:121:37\nat /Users/lucascarvalho/firmly/foundation-edge/server/router.js:119:20\nat Object.handle (/Users/lucascarvalho/firmly/foundation-edge/node_modules/itty-router/index.js:1:614)\nat Object.apply (/Users/lucascarvalho/firmly/foundation-edge/server/metrics/honeycomb/wrappers/module-wrapper.js:210:32)\nat ServiceWorkerGlobalScope.[kDispatchFetch] (/Users/lucascarvalho/.nvm/versions/node/v18.13.0/lib/node_modules/wrangler/node_modules/@miniflare/core/src/standards/event.ts:385:13)\nat Server.<anonymous> (/Users/lucascarvalho/.nvm/versions/node/v18.13.0/lib/node_modules/wrangler/node_modules/@miniflare/http-server/src/index.ts:291:20)',
            };

            const { postAlertToTeams } = await import('../../../alerts/teams.js');
            await postAlertToTeams(context, 'www.teams.com', error);

            expect(httpClientMock.post).toBeCalledWith(context, 'www.teams.com', {
                json: teamsCompleteMessage,
                noCookieJar: true,
                processResponse: false,
                name: 'teams-alert',
            });
        });

        it('Should post alert to Teams even when information is incomplete', async () => {
            const httpClientMock = await import('../../../clients/http-client.js');
            httpClientMock.post = vi.fn();

            const context = {
                request: {},
                req: {},
                res: {},
            };

            const { postAlertToTeams } = await import('../../../alerts/teams.js');
            await postAlertToTeams(context, 'www.teams.com', {});

            expect(httpClientMock.post).toBeCalledWith(context, 'www.teams.com', {
                name: 'teams-alert',
                json: teamsIncompleteMessage,
                noCookieJar: true,
                processResponse: false,
            });
        });

        it('Should log an error if TEAMS_URL is not defined', async () => {
            const context = {
                req: {},
                res: {},
                env: {},
            };

            const errorLoggerModule = await import('../../../utils/log.js');
            const errorLoggerMock = vi.fn();
            errorLoggerModule.getLogger = vi.fn().mockReturnValue({
                error: errorLoggerMock,
            });

            const { postAlertToTeams } = await import('../../../alerts/teams.js');
            await postAlertToTeams(context, null, {});

            expect(errorLoggerMock).toBeCalledWith('Teams URL is required to post the alert on Teams');
        });

        it('Should log an error if call to Teams fails', async () => {
            const httpClientMock = await import('../../../clients/http-client.js');
            const error = new Error('POST failed');
            httpClientMock.post = vi.fn().mockRejectedValue(error);

            const errorLoggerModule = await import('../../../utils/log.js');
            const errorLoggerMock = vi.fn();
            errorLoggerModule.getLogger = vi.fn().mockReturnValue({
                error: errorLoggerMock,
            });

            const context = {
                request: {},
                req: {},
                res: {},
            };

            const { postAlertToTeams } = await import('../../../alerts/teams.js');
            await postAlertToTeams(context, 'www.teams.com', {});

            expect(errorLoggerMock).toBeCalledWith('Error posting alert to Teams', error);
        });
    });
});
