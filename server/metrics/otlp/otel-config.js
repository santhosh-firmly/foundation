import { MultiSpanExporterAsync, BatchTraceSpanProcessor, OTLPExporter } from '@firmly/otel-cf-workers';
import { ConsoleExporter } from './console-exporter.js';
import { R2Exporter } from './r2-exporter.js';
import { getLogger } from '../../../utils/log.js';

const logger = getLogger(`otel`);
/**
 * Adding exporters for Honeycomb, Baselime and R2
 * Adding a console exporter for non-prod environments.
 * @param {*} env
 * @param {*} _trigger
 * @returns
 */
export const otelConfig = (env) => {
    const exporters = [];
    if (env?.HONEYCOMB_API_KEY) {
        exporters.push(
            new OTLPExporter({
                url: 'https://api.honeycomb.io/v1/traces',
                headers: { 'x-honeycomb-team': env.HONEYCOMB_API_KEY },
            }),
        );
    }
    if (env?.BASELIME_API_KEY) {
        exporters.push(
            new OTLPExporter({
                url: 'https://otel.baselime.io/v1',
                headers: { 'x-api-key': env.BASELIME_API_KEY },
            }),
        );
    }
    if (env?.events_bucket) {
        exporters.push(new R2Exporter(env, env.SERVICE_NAME, logger));
    }
    exporters.push(new ConsoleExporter({ prettyPrint: false, logger }));
    return {
        spanProcessors: new BatchTraceSpanProcessor(new MultiSpanExporterAsync(exporters)),
        service: { name: env?.SERVICE_NAME ?? env?.HONEYCOMB_DATASET ?? env?.BASELIME_DATASET },
    };
};
