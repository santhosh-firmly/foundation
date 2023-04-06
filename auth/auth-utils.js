import { ErrorInvalidToken, ErrorMissingAppId, ErrorMissingAuthHeader, ErrorUnauthorized } from '../errors.js';

export function getBearerToken(headers) {
    const authHeader = headers.authorization;
    if (authHeader) {
        const [scope, token] = authHeader.split(' ');
        return scope.toLowerCase() === 'bearer' ? token : null;
    }
    return null;
}

export function getAppIdHeader(context) {
    try {
        const { headers } = context.req;
        const appId = headers['x-firmly-app-id'];
        if (!appId) {
            throw ErrorMissingAuthHeader;
        }
        return appId;
    } catch (e) {
        throw ErrorMissingAppId;
    }
}

export function getAuthorizationHeader(context) {
    try {
        const { headers } = context.req;
        const token = headers['x-firmly-authorization'] || getBearerToken(headers);
        if (!token) {
            throw ErrorMissingAuthHeader;
        }
        return token;
    } catch (e) {
        throw ErrorMissingAuthHeader;
    }
}

export function getAzureADIssuer(context) {
    return `https://sts.windows.net/${context.env.AZURE_TENANT_ID}/`;
}

export function getIdentityServiceIssuer(context) {
    return context.env.ID_SERVICE_ISS_URI;
}

export function getIssuerFromUnverifiedClaims(token) {
    let claims;
    try {
        const [, payload] = token.split('.');
        claims = JSON.parse(atob(payload));
    } catch {
        throw ErrorInvalidToken;
    }
    return claims.iss;
}

export function assertClaims(claims, mandatoryClaims, mandatoryGroups = null) {
    (mandatoryClaims || []).forEach((mandatoryClaim) => {
        if (!claims[mandatoryClaim] || claims[mandatoryClaim].length === 0) {
            throw ErrorUnauthorized;
        }
    });

    (mandatoryGroups || []).forEach((group) => {
        if (claims.groups.indexOf(group) < 0) {
            throw ErrorUnauthorized;
        }
    });
}
