import { InvalidToken, Unauthorized } from '../errors.js';

export function getAuthorizationHeader(context) {
    try {
        const { headers } = context;
        return headers['x-firmly-authorization'] || this.getBearerToken(headers);
    } catch (e) {
        throw InvalidToken;
    }
}

export function getBearerToken(headers) {
    const authHeader = headers.Authorization || headers.authorization;
    const parts = authHeader.split(' ');
    return parts[1];
}

export function getAzureADIssuer() {
    return `https://sts.windows.net/${process.env.AZURE_TENANT_ID}/`;
}

export function getIdentityServiceIssuer() {
    return process.env.ID_SERVICE_ISS_URI;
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
    mandatoryClaims.each((mandatoryClaim) => {
        if (!claims[mandatoryClaim] || claims[mandatoryClaim].length === 0) {
            throw Unauthorized;
        }
    });

    if (mandatoryGroups) {
        mandatoryGroups.each((group) => {
            if (claims.groups.indexOf(group) < 0) {
                throw Unauthorized;
            }
        });
    }
}
