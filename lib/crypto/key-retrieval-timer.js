import crypto from 'crypto';
import _ from 'lodash';
import AzureCertificate from '../azure-certificate.js';
import SecretAccessor from '../secrets-accessor.js';

export const getKeysFromCertificate = async (certificate) => {
    const certificateSecret = await AzureCertificate.getCertificateSecret(certificate.name, certificate.version);
    const splittedCertificate = certificateSecret.value.split('-----END PRIVATE KEY-----\n');
    const privateKey = `${splittedCertificate[0]}-----END PRIVATE KEY-----\n`;
    const pemCertificate = splittedCertificate[1];

    const publicKey = crypto.createPublicKey(pemCertificate);

    return {
        version: certificate.version,
        private_key: privateKey,
        created_on: certificate.createdOn,
        certificate: pemCertificate,
        jwk_public_key: publicKey.export({ format: 'jwk' }),
    };
};

export const getCertificatesToBeMaintained = (certificateProperties = []) => {
    // Make sure certificates are ordered by time
    certificateProperties.sort((a, b) => new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime());
    const currentTime = new Date().getTime();
    const keysToBeMaintained = [];
    const thresholdInMinutes = 15;

    // eslint-disable-next-line no-restricted-syntax
    for (const cert of certificateProperties) {
        keysToBeMaintained.push(cert);
        const timeSinceCreationInMinutes = (currentTime - new Date(cert.createdOn).getTime()) / 1000 / 60;
        if (timeSinceCreationInMinutes > thresholdInMinutes) {
            break;
        }
    }

    return keysToBeMaintained;
};

export const fetchAesKeys = async (aesKeyPromiseResolver) => {
    try {
        const secretAccessor = SecretAccessor.getInstance();
        let aesKeys = await secretAccessor.getSecretVersions('internalCommKey');

        // Make sure AES keys are sorted by creation date.
        aesKeys = _.chain(aesKeys).filter('enabled').sortBy('createdOn').reverse().value();

        aesKeys = await Promise.all(
            aesKeys.map(async (secretVersion) => {
                const secret = await secretAccessor.getSecret('internalCommKey', secretVersion.version, false);
                const key = Buffer.from(secret.value, 'base64');

                // Since Azure does not allow versions to manually setup, we need to rely on
                // the tags to track the same secret when it is shared across multiple services.
                const { version } = secret.properties.tags;
                return { key, version, createdOn: secret.properties.createdOn };
            }),
        );

        global.firmly = global.firmly || {};
        global.firmly.vault_messenger_aes_keys = _.keyBy(aesKeys, 'version');
        global.firmly.vault_messenger_aes_keys.current = _.maxBy(aesKeys, 'createdOn');

        if (aesKeyPromiseResolver) {
            aesKeyPromiseResolver(global.firmly.vault_messenger_aes_keys);
        }

        console.info('AES Key retrieved from vault successfully');
    } catch (e) {
        console.error('Unable to fetch AES keys from vault', e);
    }
};

export const fetchRsaKeys = async (keyPromiseResolver) => {
    try {
        const certificateProperties = await AzureCertificate.getCertificateProperties('VaultMessengerKeys');
        const rawCertificates = getCertificatesToBeMaintained(certificateProperties);

        const keys = await Promise.all(rawCertificates.map(getKeysFromCertificate));

        if (keyPromiseResolver) {
            keyPromiseResolver(keys);
        }

        global.firmly = global.firmly || {};
        global.firmly.vault_messenger_rsa_keys = keys;
        console.info('Keys retrieved from vault successfully');
    } catch (e) {
        console.error('Unable to fetch keys from vault');
    }
};

export const fetchKeys = async (rsaKeyPromiseResolver, aesKeyPromiseResolver) => {
    await fetchRsaKeys(rsaKeyPromiseResolver);
    await fetchAesKeys(aesKeyPromiseResolver);
};

export const runTimer = async () => {
    if (_.isNil(global.firmly && global.firmly._timer_to_fetch_keys)) {
        let rsaKeyPromiseResolver;
        let aesKeyPromiseResolver;

        global.firmly = global.firmly || {};
        global.firmly.vault_messenger_rsa_keys = new Promise((resolve) => {
            rsaKeyPromiseResolver = resolve;
        });

        global.firmly.vault_messenger_aes_keys = new Promise((resolve) => {
            aesKeyPromiseResolver = resolve;
        });

        fetchKeys(rsaKeyPromiseResolver, aesKeyPromiseResolver);
        const intervalTimeInMs = process.env.FIRMLY_KEY_RETRIEVAL_PERIOD_MS || 300000; // 5 minutes
        global.firmly._timer_to_fetch_keys = setInterval(fetchKeys, intervalTimeInMs);
    }
};

if (process.env.RETRIEVE_CRYPTO_KEYS === 'true') {
    runTimer();
}

const KeyRetrievalTimer = {
    getKeysFromCertificate,
    getCertificatesToBeMaintained,
    fetchRsaKeys,
    fetchAesKeys,
    fetchKeys,
    runTimer,
};

export default KeyRetrievalTimer;
