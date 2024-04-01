import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { ENCRYPTED_ENTITIES } from './utils.js';
import { ksmEncrypt } from '../crypto/encryptor.js';

async function selectAllFrom(tableName, env) {
    const result = spawnSync(
        // No risk of SQL Injection as no external data will be used
        'wrangler',
        [`d1`, `execute`, `--json`, `--env=${env}`, `firmly-configs`, `--remote`, `--command="SELECT * from ${tableName}"`],
        {
            stdio: 'pipe',
            shell: false,
        },
    );

    const output = JSON.parse(result.stdout);

    if (output.error) {
        // This line executes in the local command line, hence, console is allowed
        // eslint-disable-next-line no-console
        console.error(output.error);
        throw new Error(`Getting data from D1 failed for table ${tableName}`);
    }

    return output[0].results;
}

export async function buildLocalStorage(dataRequired, env, publicKey) {
    const localStorage = {};

    const promises = dataRequired.map((key) => selectAllFrom(key, env));
    const results = await Promise.all(promises);

    for (let i = 0; i < dataRequired.length; i++) {
        localStorage[dataRequired[i]] = results[i].reduce((accumulator, result) => {
            accumulator[result.key] = JSON.parse(result.info);
            return accumulator;
        }, {});

        if (ENCRYPTED_ENTITIES.includes(dataRequired[i])) {
            // eslint-disable-next-line no-await-in-loop
            localStorage[dataRequired[i]] = await ksmEncrypt(localStorage[dataRequired[i]], publicKey);
        }
    }

    writeFileSync('./data.json', JSON.stringify(localStorage));
    return localStorage;
}
