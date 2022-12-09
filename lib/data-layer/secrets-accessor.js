// import AzureSecretHelper from './azure/azure-secret-helper.js';

export default class SecretAccessor {
    static _isRunningOnAzure() {
        return 'FUNCTIONS_EXTENSION_VERSION' in process.env;
    }

    static getInstance() {
        // TODO: Detect which platform is running and instantiate the appropriate metrics reporting strategy.
        if (this._isRunningOnAzure()) {
            // return AzureSecretHelper.getInstance();
        }
        throw new Error('Unable to identify the platform');
    }
}
