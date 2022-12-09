/* eslint-disable max-classes-per-file */
// import AzureAppInsights from './azure/azure-app-insights.js';

class NoMetricsReporter {
    /**
     * Wrapper to time the execution. No metrics will be collected.
     *
     * @param {function} func sync or async function to be timed and tracked.
     */
    async _timed(func) {
        return func();
    }

    /**
     * Wrapper to time the execution of a function and report it as a dependency.
     * No metrics will be collected. (@see _timed)
     *
     * @param {string} target
     * @param {string} name
     * @param {string} data
     * @param {string} dependencyTypeName
     * @param {function} func
     */
    async timed(target, name, data, dependencyTypeName, func) {
        return func();
    }

    /**
     * No metrics will be collected. (@see _timed)
     *
     * @param {object} context Object containing an AzureContext and the current HTTP request.
     * @param {function} func Function wrapped by the recently created context.
     */
    async wrapIncomingHttpRequest(context, func) {
        return func();
    }

    // eslint-disable-next-line no-unused-vars, no-empty-function
    async reportDuration(context, type, startTime, duration) {}
}

export default class Metrics {
    constructor(metricsReportingStrategy) {
        this.metricsReportingStrategy = metricsReportingStrategy;
    }

    static _isRunningOnAzure() {
        return 'APPLICATIONINSIGHTS_CONNECTION_STRING' in process.env;
    }

    static getInstance() {
        // TODO: Detect which platform is running and instantiate the appropriate metrics reporting strategy.
        if (this._isRunningOnAzure()) {
            // return AzureAppInsights.getInstance();
        }
        // Metrics reporting and instrumentation should not be fatal.
        // Return a wrapper that won't block the server/script execution.
        return new NoMetricsReporter();
    }

    /**
     * Wrapper to time the execution of an inner function, track if it
     * is successful or not and report metrics.
     *
     * @param {function} func sync or async function to be timed and tracked.
     * @param {function} metricReporter function to report metrics.
     */
    async _timed(func, metricReporter) {
        return this.metricsReportingStrategy._timed(func, metricReporter);
    }

    /**
     * Wrapper to time the execution of a function and report it as a dependency (@see _timed)
     *
     * @param {string} target
     * @param {string} name
     * @param {string} data
     * @param {string} dependencyTypeName
     * @param {function} func
     */
    async timed(target, name, data, dependencyTypeName, func) {
        return this.metricsReportingStrategy.timed(target, name, data, dependencyTypeName, func);
    }

    /**
     * Wraps the inner function creating a tracking context to allow debuggning and tracing of the context execution.
     * Tracks the execution time and handles parent and child operations to assemble debugging timelines. (@see _timed)
     *
     * @param {object} context Object containing an AzureContext and the current HTTP request.
     * @param {function} func Function wrapped by the recently created context.
     */
    async wrapIncomingHttpRequest(context, func) {
        return this.metricsReportingStrategy.wrapIncomingHttpRequest(context, func);
    }

    // eslint-disable-next-line no-unused-vars, no-empty-function
    async reportDuration(context, type, startTime, duration) {}
}
