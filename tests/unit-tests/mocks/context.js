import { ErrorCartNotFound } from '../../../errors.js';

class SessionStateMock {
    constructor(data = {}) {
        this.data = data;
    }

    getCartId() {
        return '00000000-0000-0000-0000-000000000000';
    }

    setExternalCartId(externalCartId) {
        this.data.external_cart_id = externalCartId;
        return this.data.external_cart_id;
    }

    getExternalCartId(throwOnError = true) {
        if (throwOnError && !this.data.external_cart_id) {
            throw ErrorCartNotFound;
        }
        return this.data.external_cart_id;
    }

    getLineItemId() {
        return '00000000-0000-0000-0000-000000000000';
    }

    get(key) {
        return this.data[key];
    }

    set(key, value) {
        this.data[key] = value;
        return this.data[key];
    }
}

export function createContextMockWithFetch(sessionStateContents, envAttributes = {}, customStoreInfo = {}) {
    let cachedSessionState;
    let context = {
        // In order to run code written for CloudFlare (Which uses Service Worker API) to run in node.js,
        // it is needed to add the global fetch function.
        fetch,
        shopConfig: {
            base_url: 'https://demandwarewebsite.com',
            store_info: {
                client_id: 'clientId',
                site_id: 'siteId',
                ...customStoreInfo,
            },
        },
        getSessionState: async () => {
            if (!cachedSessionState) {
                cachedSessionState = new SessionStateMock(sessionStateContents);
            }

            return cachedSessionState;
        },
        env: {
            ...envAttributes,
        },
    };

    return context;
}
export function createContextMockWithFetchAndNoCookieJar(envAttributes = {}, customStoreInfo = {}) {
    let context = {
        // In order to run code written for CloudFlare (Which uses Service Worker API) to run in node.js,
        // it is needed to add the global fetch function.
        fetch,
        shopConfig: {
            base_url: 'https://demandwarewebsite.com',
            store_info: {
                client_id: 'clientId',
                site_id: 'siteId',
                ...customStoreInfo,
            },
        },
        getSessionState: undefined,
        env: {
            ...envAttributes,
        },
    };

    return context;
}

export function createContextMockWithProxyThroughtEnv(sessionStateContents) {
    let env = {
        PROXY_KEY: '1234',
        PROXY_SFO: 'sfo.proxy.com',
        CF_ACCESS_CLIENT_ID: '123',
        CF_ACCESS_CLIENT_SECRET: '456',
        service_certificate: {
            fetch: {
                bind: () => contextMockWithFetch.fetch.bind(contextMockWithFetch.fetch),
            },
        },
    };
    const contextMockWithFetch = createContextMockWithFetch(sessionStateContents, env);

    return contextMockWithFetch;
}

export default function createContextMock(additionalAttributes = {}, envAttributes = {}) {
    return {
        ...additionalAttributes,
        caches: globalThis.originalCaches || globalThis.caches,
        env: {
            SECRET_keyName: `-----BEGIN PRIVATE KEY-----
            MIIEvwIBADANBgkqhkiG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDboVXwhZ409H30
            J9eJISlOG4dKHs0gMiCW6FR5s2ggzVN6jM0OpZmyaUjF9PkQb4aHSJMzortXYWXm
            DAWlh/lMh87qAER/sYJLdGER2/HGkOXDBZlBrwIL8H3toXYi1aGArIn1xgndRVJs
            f+y8Dx6Sy8BzkNPup2Jdp/3BCNiYJctZ+Kl9R5euWh83olHBkKhZuMjU8b8hCKle
            Q2o7GuR00JBHSERNjlLFg7T2FRMEIyj4EF4IOpWhAg/XuxsIT2OSZoFA1m/d6jB/
            Uu8mTNZ9dU2ydz39qIN08DkzgWXJXIi9LzeMmklnwoE5MFOeckUmV7b9Bwc8WnHN
            fJJBz65rAgMBAAECggEBAMG36wJMCMAyiknpPm3ghvsywsC4rDrim+YfJCt397c/
            A4uLV2681/UKcjrQmUJK7EC03clklpM7AFLJdc2MQnKjMvkopUJwAjmle9zxv65h
            rZa3gHbz8v0u8RPBH18YSOwiw0i5lYfKlinHJ7q0J0ZZWvVT3+qXTubGvsYdlFWV
            FaydS/T0z4WG2vfd90Mxrz4cKKMsgQ5UHJo9QvwUIXLhH1vR/tXwN4juUtgFypWT
            UqZ8fcCI3NTkq195VNk9B/HANxws4Y2JUZ9G1c1QYJOFRUNRPT08f/YX1sNGSYA7
            OSm1z7fY8KJRvhGi2EueZXnalVg83nHZ8Ono7adYYAECgYEA+EO5s+UDOGmLH8hL
            yrEfDcV20SDzV+m2eDO0opaC4CBkKYG1e1OTwyz3fcLdDtXw3IVerZC7fOocwGDD
            qfzoqAgaW8v3Q7rJSmUlFSkZWs8EYfpEvV9YplJilqtdk3cfk9aftiylfh0Hn+v+
            /xgB0S017OhYVmeUQDZi4PdvsAECgYEA4nk1m526imKLpy5tVbFMVaOEY90EGhUc
            +Q7F1PH4o7s3DpIEe/G7eOTQj1+lAObPmrwUx7DQbp5heeiYNvEvHKhjv1RSLFfw
            7TiP8SsKprKZrcysXA2XtsDdw4C54S59sqOTrN/24d9j7hcDOBLACltZ3nCzWwWx
            FCvQ9A+BHmsCgYEAsLyN9Aohm8RPHYYapqYnBEfBySka80fW9YVhn6lkbCfDBmVn
            i+84ruZRHf9eHZSiTmrHtunk/w0vAKkiQd5gxlZWZWkzkszjRYnxtzm16hab+SAQ
            VXwOAQF/W+GM0VEpcraEpkzsV3ZVGj0IIBO4H3B/BjN1x7UfLgNJqvubUAECgYEA
            2GvEUuWz8bKiiizPxugbbmtIhLYcyWALw+XeH9TsKmsp/f6D0n37DVh8Bcb8w5PO
            KKw7n2jUhiFMPVeMvlRVFSnFyH0n2cBgOBGpXGopT4u1WGUTARTsOnSsd7t35jyr
            Wh7/bGDKaKc1s7zCEr+4TS1nAC7q9rzFr+T/VXvLg+kCgYB0ZOUIEuGudCwWKR5v
            s2EIFObQN/vsWNrPV4FPayi6ATBCWMult3Gj95JD+tK/HuYma/WIsWLZ6iHdR8Sy
            ImcyH64hb9mbpUgNngvLvXX+5tbqet2p7I13YhGaEmToe5KYWlp1JuI7+CMJf43I
            1o3eNDK3qcyEeiNt8wUtYaySJQ==
            -----END PRIVATE KEY-----`,
            SECRET_keyName_version: '1234567890',
            SECRET_IdentityServiceSigningKey: `-----BEGIN PRIVATE KEY-----
            MIIEvwIBADANBgkqhkiG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDboVXwhZ409H30
            J9eJISlOG4dKHs0gMiCW6FR5s2ggzVN6jM0OpZmyaUjF9PkQb4aHSJMzortXYWXm
            DAWlh/lMh87qAER/sYJLdGER2/HGkOXDBZlBrwIL8H3toXYi1aGArIn1xgndRVJs
            f+y8Dx6Sy8BzkNPup2Jdp/3BCNiYJctZ+Kl9R5euWh83olHBkKhZuMjU8b8hCKle
            Q2o7GuR00JBHSERNjlLFg7T2FRMEIyj4EF4IOpWhAg/XuxsIT2OSZoFA1m/d6jB/
            Uu8mTNZ9dU2ydz39qIN08DkzgWXJXIi9LzeMmklnwoE5MFOeckUmV7b9Bwc8WnHN
            fJJBz65rAgMBAAECggEBAMG36wJMCMAyiknpPm3ghvsywsC4rDrim+YfJCt397c/
            A4uLV2681/UKcjrQmUJK7EC03clklpM7AFLJdc2MQnKjMvkopUJwAjmle9zxv65h
            rZa3gHbz8v0u8RPBH18YSOwiw0i5lYfKlinHJ7q0J0ZZWvVT3+qXTubGvsYdlFWV
            FaydS/T0z4WG2vfd90Mxrz4cKKMsgQ5UHJo9QvwUIXLhH1vR/tXwN4juUtgFypWT
            UqZ8fcCI3NTkq195VNk9B/HANxws4Y2JUZ9G1c1QYJOFRUNRPT08f/YX1sNGSYA7
            OSm1z7fY8KJRvhGi2EueZXnalVg83nHZ8Ono7adYYAECgYEA+EO5s+UDOGmLH8hL
            yrEfDcV20SDzV+m2eDO0opaC4CBkKYG1e1OTwyz3fcLdDtXw3IVerZC7fOocwGDD
            qfzoqAgaW8v3Q7rJSmUlFSkZWs8EYfpEvV9YplJilqtdk3cfk9aftiylfh0Hn+v+
            /xgB0S017OhYVmeUQDZi4PdvsAECgYEA4nk1m526imKLpy5tVbFMVaOEY90EGhUc
            +Q7F1PH4o7s3DpIEe/G7eOTQj1+lAObPmrwUx7DQbp5heeiYNvEvHKhjv1RSLFfw
            7TiP8SsKprKZrcysXA2XtsDdw4C54S59sqOTrN/24d9j7hcDOBLACltZ3nCzWwWx
            FCvQ9A+BHmsCgYEAsLyN9Aohm8RPHYYapqYnBEfBySka80fW9YVhn6lkbCfDBmVn
            i+84ruZRHf9eHZSiTmrHtunk/w0vAKkiQd5gxlZWZWkzkszjRYnxtzm16hab+SAQ
            VXwOAQF/W+GM0VEpcraEpkzsV3ZVGj0IIBO4H3B/BjN1x7UfLgNJqvubUAECgYEA
            2GvEUuWz8bKiiizPxugbbmtIhLYcyWALw+XeH9TsKmsp/f6D0n37DVh8Bcb8w5PO
            KKw7n2jUhiFMPVeMvlRVFSnFyH0n2cBgOBGpXGopT4u1WGUTARTsOnSsd7t35jyr
            Wh7/bGDKaKc1s7zCEr+4TS1nAC7q9rzFr+T/VXvLg+kCgYB0ZOUIEuGudCwWKR5v
            s2EIFObQN/vsWNrPV4FPayi6ATBCWMult3Gj95JD+tK/HuYma/WIsWLZ6iHdR8Sy
            ImcyH64hb9mbpUgNngvLvXX+5tbqet2p7I13YhGaEmToe5KYWlp1JuI7+CMJf43I
            1o3eNDK3qcyEeiNt8wUtYaySJQ==
            -----END PRIVATE KEY-----`,
            SECRET_IdentityServiceSigningKey_version: '1234567890',
            ID_SERVICE_JWK_URI: 'https://keyissues.firmly.ai/key',
            ID_SERVICE_ISS_URI: 'https://keyissues.firmly.ai',
            AZURE_TENANT_ID: '98186320-48ac-4b11-b1af-9f6b0b140a45',
            ...envAttributes,
        },
    };
}
