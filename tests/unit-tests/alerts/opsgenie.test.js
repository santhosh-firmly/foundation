import { describe, it, expect, vi, beforeEach } from 'vitest';
import { attachAlertFunction } from '../../../alerts/index.js';
import { setInstanceId } from '../../../platforms/cloudflare/common.js';
import { ErrorDomainNotFound, ErrorStoreUnavailable, ErrorUnexpected } from '../../../errors.js';

vi.mock('../../../clients/http-client.js', async (importOriginal) => ({
    ...(await importOriginal()),
}));

vi.mock('../../../utils/log.js', async (importOriginal) => ({
    ...(await importOriginal()),
}));

beforeEach(() => {
    vi.resetModules();
});

function mockGenieTest() {
    const context = {
        appName: 'store-service',
        appVersion: '1.0.128',
        route: {
            name: 'get-cart',
        },
        request: new Request('https://api.firmly.tools/api/v1/carts', {
            headers: {
                'cf-ray': 'ray',
            },
        }),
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
            GENIE_KEY: 'genieKey',
            HONEYCOMB_DATASET: 'requests-dev',
        },
        authInfo: {
            deviceid: 'device_id',
            sub: 'partner',
        },
        tracer: {
            getTraceId: () => 'trace_id',
        },
        fetch: vi.fn().mockResolvedValue(new Response('', { status: 200 })),
    };
    context.domain = 'firmlyai.myshopify.com';
    setInstanceId('ea6a7a');

    attachAlertFunction(context);
    return { context };
}

describe('opsgenie', () => {
    describe('postAlertToOpsgenie', () => {
        it('Should post alert to OpsGenie for stack traces', async () => {
            // Mocks
            var { context } = mockGenieTest();
            let httpPromise;
            context.ctx = {
                waitUntil: vi.fn().mockImplementation(async (promise) => {
                    httpPromise = promise;
                }),
            };
            const error = {
                message: 'test',
                stack: 'Error: test\nat execute (/Users/lucascarvalho/firmly/store-service-edge/src/routes/cart/add-line-item.js:14:59)\nat Object.executeOnAdapter (/Users/lucascarvalho/firmly/store-service-edge/src/service/adapter-monolithic-strategy.js:42:26)\nat apiFactoryWrapper (/Users/lucascarvalho/firmly/store-service-edge/src/service/store-service.js:28:16)\nat /Users/lucascarvalho/firmly/foundation-edge/server/router.js:121:37\nat /Users/lucascarvalho/firmly/foundation-edge/server/router.js:119:20\nat Object.handle (/Users/lucascarvalho/firmly/foundation-edge/node_modules/itty-router/index.js:1:614)\nat Object.apply (/Users/lucascarvalho/firmly/foundation-edge/server/metrics/honeycomb/wrappers/module-wrapper.js:210:32)\nat ServiceWorkerGlobalScope.[kDispatchFetch] (/Users/lucascarvalho/.nvm/versions/node/v18.13.0/lib/node_modules/wrangler/node_modules/@miniflare/core/src/standards/event.ts:385:13)\nat Server.<anonymous> (/Users/lucascarvalho/.nvm/versions/node/v18.13.0/lib/node_modules/wrangler/node_modules/@miniflare/http-server/src/index.ts:291:20)',
            };

            // Test
            context.alert({
                responseError: error,
            });
            await httpPromise;

            expect(context.fetch).toBeCalledWith('https://api.opsgenie.com/v2/alerts', {
                name: 'opsgenie-create-alert',
                headers: {
                    authorization: 'GenieKey genieKey',
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    message: 'AlertableResponse: firmlyai.myshopify.com get-cart',
                    alias: 'Zqez3OjZuAq5W4ugmKrERKDr0cKUBpOqAK8jNHRlneM=',
                    tags: ['store-service', 'partner', 'firmlyai.myshopify.com', 'get-cart'],
                    details: {
                        Application: 'store-service',
                        Version: '1.0.128',
                        Instance: 'ea6a7a',
                        Platform: 'partner',
                        Domain: 'firmlyai.myshopify.com',
                        RayID: 'ray',
                        Partner: 'partner',
                        'Device ID': 'device_id',
                        'Route Name': 'get-cart',
                        'Request URL': 'https://api.firmly.tools/api/v1/carts',
                        'Request Params': {
                            domain: 'firmlyai.myshopify.com',
                        },
                        Trace: 'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev/trace?trace_id=trace_id&trace_start_ts=0&trace_end_ts=7200',
                        'Traces from same device':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22device_id%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22device_id%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same alert':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22alert_dedup_key%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22Zqez3OjZuAq5W4ugmKrERKDr0cKUBpOqAK8jNHRlneM%3D%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same domain':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22domain%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22firmlyai.myshopify.com%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same partner':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22partner%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22partner%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                    },
                    entity: 'get-cart',
                    source: 'partner',
                    priority: 'P2',
                }),
            });
        });

        it('Should post alert to OpsGenie for store unavailable response', async () => {
            // Mocks
            var { context } = mockGenieTest();
            let httpPromise;
            context.ctx = {
                waitUntil: vi.fn().mockImplementation(async (promise) => {
                    httpPromise = promise;
                }),
            };

            // Test
            context.alert({
                responseError: ErrorStoreUnavailable,
            });
            await httpPromise;

            // Result
            expect(context.fetch).toBeCalledWith('https://api.opsgenie.com/v2/alerts', {
                name: 'opsgenie-create-alert',
                headers: {
                    authorization: 'GenieKey genieKey',
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    message: 'MerchantIntegrationUnavailable: firmlyai.myshopify.com get-cart',
                    alias: 'DWt/+STnfJ8CXKVueWrjieiNEkWS4E3uyPkozlSERNo=',
                    tags: ['store-service', 'partner', 'firmlyai.myshopify.com', 'get-cart'],
                    details: {
                        Application: 'store-service',
                        Version: '1.0.128',
                        Instance: 'ea6a7a',
                        Platform: 'partner',
                        Domain: 'firmlyai.myshopify.com',
                        RayID: 'ray',
                        Partner: 'partner',
                        'Device ID': 'device_id',
                        'Route Name': 'get-cart',
                        'Request URL': 'https://api.firmly.tools/api/v1/carts',
                        'Request Params': {
                            domain: 'firmlyai.myshopify.com',
                        },
                        Trace: 'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev/trace?trace_id=trace_id&trace_start_ts=0&trace_end_ts=7200',
                        'Traces from same device':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22device_id%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22device_id%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same alert':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22alert_dedup_key%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22DWt%2F%2BSTnfJ8CXKVueWrjieiNEkWS4E3uyPkozlSERNo%3D%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same domain':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22domain%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22firmlyai.myshopify.com%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same partner':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22partner%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22partner%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                    },
                    entity: 'get-cart',
                    source: 'partner',
                    priority: 'P1',
                }),
            });
        });

        it('Should post alert to OpsGenie for other alertable errors - 500', async () => {
            // Mocks
            var { context } = mockGenieTest();
            let httpPromise;
            context.ctx = {
                waitUntil: vi.fn().mockImplementation(async (promise) => {
                    httpPromise = promise;
                }),
            };

            // Test
            context.alert({
                responseError: ErrorUnexpected,
            });
            await httpPromise;

            // Result
            expect(context.fetch).toBeCalledWith('https://api.opsgenie.com/v2/alerts', {
                name: 'opsgenie-create-alert',
                headers: {
                    authorization: 'GenieKey genieKey',
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    message: 'InternalServerError: firmlyai.myshopify.com get-cart',
                    alias: 'y1re4UomZOZ3CQlehWt+k9cKTTO9QExf26isqWNPpUI=',
                    tags: ['store-service', 'partner', 'firmlyai.myshopify.com', 'get-cart'],
                    details: {
                        Application: 'store-service',
                        Version: '1.0.128',
                        Instance: 'ea6a7a',
                        Platform: 'partner',
                        Domain: 'firmlyai.myshopify.com',
                        RayID: 'ray',
                        Partner: 'partner',
                        'Device ID': 'device_id',
                        'Route Name': 'get-cart',
                        'Request URL': 'https://api.firmly.tools/api/v1/carts',
                        'Request Params': {
                            domain: 'firmlyai.myshopify.com',
                        },
                        Trace: 'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev/trace?trace_id=trace_id&trace_start_ts=0&trace_end_ts=7200',
                        'Traces from same device':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22device_id%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22device_id%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same alert':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22alert_dedup_key%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22y1re4UomZOZ3CQlehWt%2Bk9cKTTO9QExf26isqWNPpUI%3D%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same domain':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22domain%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22firmlyai.myshopify.com%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same partner':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22partner%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22partner%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                    },
                    entity: 'get-cart',
                    source: 'partner',
                    priority: 'P1',
                }),
            });
        });

        it('Should post alert to OpsGenie for other alertable errors 2', async () => {
            // Mocks
            var { context } = mockGenieTest();
            let httpPromise;
            context.ctx = {
                waitUntil: vi.fn().mockImplementation(async (promise) => {
                    httpPromise = promise;
                }),
            };

            // Test
            context.alert({
                responseError: ErrorDomainNotFound,
            });
            await httpPromise;

            // Result
            expect(context.fetch).toBeCalledWith('https://api.opsgenie.com/v2/alerts', {
                name: 'opsgenie-create-alert',
                headers: {
                    authorization: 'GenieKey genieKey',
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    message: 'AlertableResponse: firmlyai.myshopify.com get-cart',
                    alias: 'CtRZjtszNgjLIl13XYJEnSlRtr+iVhxCyhhzHf4l2HY=',
                    tags: ['store-service', 'partner', 'firmlyai.myshopify.com', 'get-cart'],
                    details: {
                        Application: 'store-service',
                        Version: '1.0.128',
                        Instance: 'ea6a7a',
                        Platform: 'partner',
                        Domain: 'firmlyai.myshopify.com',
                        RayID: 'ray',
                        Partner: 'partner',
                        'Device ID': 'device_id',
                        'Route Name': 'get-cart',
                        'Request URL': 'https://api.firmly.tools/api/v1/carts',
                        'Request Params': {
                            domain: 'firmlyai.myshopify.com',
                        },
                        Trace: 'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev/trace?trace_id=trace_id&trace_start_ts=0&trace_end_ts=7200',
                        'Traces from same device':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22device_id%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22device_id%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same alert':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22alert_dedup_key%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22CtRZjtszNgjLIl13XYJEnSlRtr%2BiVhxCyhhzHf4l2HY%3D%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same domain':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22domain%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22firmlyai.myshopify.com%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                        'Traces from same partner':
                            'https://ui.honeycomb.io/firmly/environments/dev/datasets/requests-dev?query=%7B%22start_time%22%3A-7200%2C%22end_time%22%3A7200%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22partner%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22partner%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D',
                    },
                    entity: 'get-cart',
                    source: 'partner',
                    priority: 'P2',
                }),
            });
        });
    });
});
