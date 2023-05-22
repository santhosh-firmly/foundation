// #region Delay
const jitterConfig = {
    retry_min_interval: 5000,
    retry_max_delay: 600000,
};

function sleep(ms) {
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve();
        }, ms);
    });
}

// "Full Jitter" algorithm taken from https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
function getDelay(numberOfRetries) {
    const floorTimeMS = Math.min(jitterConfig.retry_max_delay, jitterConfig.retry_min_interval * 2 ** numberOfRetries);
    return Math.random() * floorTimeMS;
}

// #endregion

export async function getAllTableRows(context, baseId, tableName, view = null) {
    const url = `https://api.airtable.com/v0/${baseId}/${tableName}/listRecords`;
    const headers = {
        authorization: `Bearer ${context.env.secret_airtable_key}`,
        'content-type': 'application/json',
    };

    let retryCount = 1;
    let records = [];
    let offset = null;
    const requestBody = {};
    if (view) {
        requestBody.view = view;
    }

    do {
        if (offset) {
            requestBody.offset = offset;
        }
        // eslint-disable-next-line no-await-in-loop
        const ret = await context.fetch(url, {
            name: 'airtable-list-records',
            headers,
            method: 'POST',
            body: JSON.stringify(requestBody),
        });
        if (ret.status === 429) {
            const delay = getDelay(retryCount++);
            // eslint-disable-next-line no-await-in-loop
            await sleep(delay);
        } else {
            retryCount = 0;
            if (ret.status === 200) {
                // eslint-disable-next-line no-await-in-loop
                const body = await ret.json();
                if (body.offset) {
                    offset = body.offset;
                    records.push(...body.records);
                } else {
                    // No offset found. got all the records.
                    if (records.length !== 0) {
                        records.push(...body.records);
                    } else {
                        records = body.records;
                    }
                    return { status: ret.status, body: records };
                }
            } else {
                return {
                    status: ret.status,
                    // eslint-disable-next-line no-await-in-loop
                    body: ret.headers.get('content-type')?.startsWith?.('application/json') ? await ret.json() : await ret.text(),
                };
            }
        }
    } while (retryCount < 10);

    throw new Error('Unexpected');
}

export async function updateRow(context, baseId, tableName, rowId, fields, replace = false) {
    const url = `https://api.airtable.com/v0/${baseId}/${tableName}/${rowId}`;

    let retryCount = 1;
    const requestBody = {
        fields,
    };

    do {
        // eslint-disable-next-line no-await-in-loop
        const ret = await context.fetch(url, {
            name: replace ? 'airtable-put-row' : 'airtable-patch-row',
            method: replace ? 'PUT' : 'PATCH',
            body: JSON.stringify(requestBody),
            headers: {
                authorization: `Bearer ${context.env.secret_airtable_key}`,
                'content-type': 'application/json',
            },
        });
        if (ret.status === 429) {
            const delay = getDelay(retryCount++);
            // eslint-disable-next-line no-await-in-loop
            await sleep(delay);
        } else {
            retryCount = 1;
            if (ret.status === 200) {
                return {};
            }
            // Some error, right now, not handling any errors as of now.
            // eslint-disable-next-line no-await-in-loop
            throw { statusCode: ret.status, body: await ret.text() };
        }
    } while (retryCount < 10);

    throw new Error('Unexpected');
}

export async function insertRow(context, baseId, tableName, fields) {
    const url = `https://api.airtable.com/v0/${baseId}/${tableName}`;

    let retryCount = 1;
    const requestBody = {
        records: [
            {
                fields,
            },
        ],
    };

    do {
        // eslint-disable-next-line no-await-in-loop
        const ret = await context.fetch(url, {
            name: 'airtable-insert-row',
            method: 'POST',
            body: JSON.stringify(requestBody),
            headers: {
                authorization: `Bearer ${context.env.secret_airtable_key}`,
                'content-type': 'application/json',
            },
        });
        if (ret.status === 429) {
            const delay = getDelay(retryCount++);
            // eslint-disable-next-line no-await-in-loop
            await sleep(delay);
        } else {
            retryCount = 1;
            if (ret.status === 200) {
                return {};
            }
            // Some error, right now, not handling any errors as of now.
            // eslint-disable-next-line no-await-in-loop
            throw { statusCode: ret.status, body: await ret.text() };
        }
    } while (retryCount < 10);

    throw new Error('Unexpected');
}
