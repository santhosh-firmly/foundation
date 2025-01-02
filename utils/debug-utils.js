export function isDebugModeEnabled(context) {
    const debugEnvs = ['dev', 'qa', 'uat'];
    return debugEnvs.includes(context?.env?.FIRMLY_ENV) && context?.env?.DEBUG_STORE;
}
