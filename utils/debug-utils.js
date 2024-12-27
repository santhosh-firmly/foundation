export function isDebugMode(context, debugSessionId) {
    if (!debugSessionId) return false;

    const debugEnvs = ['dev', 'qa', 'uat'];
    return debugEnvs.includes(context.env.FIRMLY_ENV) && context.env.DEBUG_STORE;
}
