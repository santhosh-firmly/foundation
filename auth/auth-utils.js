import { InvalidToken, Unauthorized } from '../errors.js';

export function getBearerToken(headers) {
    const authHeader = headers.authorization;
    if (authHeader) {
        const [scope, token] = authHeader.split(' ');
        return scope.toLowerCase() === 'bearer' ? token : null;
    }
    return null;
}

export function getAuthorizationHeader(context) {
    try {
        const { headers } = context.req;
        const token = headers['x-firmly-authorization'] || getBearerToken(headers);
        if (!token) {
            throw InvalidToken;
        }
        return token;
    } catch (e) {
        throw InvalidToken;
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
        throw InvalidToken;
    }
    return claims.iss;
}

export function assertClaims(claims, mandatoryClaims, mandatoryGroups = null) {
    (mandatoryClaims || []).forEach((mandatoryClaim) => {
        if (!claims[mandatoryClaim] || claims[mandatoryClaim].length === 0) {
            throw Unauthorized;
        }
    });

    if (mandatoryGroups) {
        (mandatoryGroups || []).forEach((group) => {
            if (claims.groups.indexOf(group) < 0) {
                throw Unauthorized;
            }
        });
    }
}
