const globalConfig = {
    /* OBSERVATION: Foundation has many unused files and exports since it's used by other packages.
     * To avoid creating a confusing and complex configuration, the validation for files and exports is disabled.
     */
    rules: {
        files: 'off',
        exports: 'off',
    },
    workspaces: {
        '.': {
            ignore: ['utils/dash.js'], // utils/dash.js - filterObjectBy|OmitBy Duplicated and used by other packages.
            ignoreBinaries: ['check-outdated'],
            ignoreDependencies: ['cross-env', 'cloudflare', 'web-bot-auth'],
        },
    },
};

export default globalConfig;
