import _ from 'lodash';
import Errors from '../errors.json' assert { type: 'json' };

export default class AuthUtils {
    static getAuthorizationHeader(context) {
        try {
            const { headers } = context;
            return headers['x-firmly-authorization'] || this.getBearerToken(headers);
        } catch (e) {
            throw Errors.InvalidToken;
        }
    }

    static getBearerToken(headers) {
        const authHeader = headers.Authorization || headers.authorization;
        const parts = authHeader.split(' ');
        return parts[1];
    }

    static getAzureADIssuer() {
        return `https://sts.windows.net/${process.env.AZURE_TENANT_ID}/`;
    }

    static getIdentityServiceIssuer() {
        return process.env.ID_SERVICE_ISS_URI;
    }

    static getIssuerFromUnverifiedClaims(token) {
        let claims;
        try {
            const [,payload,] = token.split('.');
            claims = JSON.parse(atob(payload));
        } catch {
            throw Errors.InvalidToken;
        }
        return claims.iss;
    }

    static assertClaims(claims, mandatoryClaims, mandatoryGroups = null) {
        _.each(mandatoryClaims, (mandatoryClaim) => {
            if (_.isEmpty(claims[mandatoryClaim])) {
                throw Errors.Unauthorized;
            }
        });

        if (mandatoryGroups) {
            _.each(mandatoryGroups, (group) => {
                if (_.indexOf(claims.groups, group) < 0) {
                    throw Errors.Unauthorized;
                }
            });
        }
    }
}
