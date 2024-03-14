import { expect, jest } from '@jest/globals';

describe('Build Local Storage', () => {
    describe('buildLocalStorage', () => {
        it('Should throw Error if wrangler command fails', async () => {
            const error = {
                text: 'A request to the Cloudflare API (/accounts/edefa8570f305f587d4a564abd8bdc80/d1/database/f1e42435-758a-4abf-842d-2303131a96a1/query) failed.',
                notes: [{ text: 'no such table: storesss [code: 7500]' }],
                kind: 'error',
                name: 'APIError',
                code: 7500,
            };

            jest.unstable_mockModule('node:child_process', () => ({
                spawnSync: jest.fn().mockReturnValue({
                    stdout: JSON.stringify({ error }),
                }),
            }));

            const { buildLocalStorage } = await import('../../data-management/local-storage-builder');
            await expect(buildLocalStorage(['storesss'], 'dev')).rejects.toEqual(
                new Error('Getting data from D1 failed for table storesss'),
            );
        });

        it('Should build the local storage file from D1 database', async () => {
            jest.unstable_mockModule('node:child_process', () => ({
                spawnSync: jest.fn().mockReturnValue({
                    stdout: JSON.stringify([
                        {
                            results: [
                                {
                                    key: 'butter-skin.com',
                                    info: '{"store_id":"butter-skin.com"}',
                                    soft_delete: 0,
                                    created_at: '2024-01-28 23:00:11',
                                    updated_at: '2024-01-28 23:00:11',
                                },
                            ],
                        },
                    ]),
                }),
            }));

            const writeFileSyncMock = jest.fn();
            jest.unstable_mockModule('node:fs', () => ({
                writeFileSync: writeFileSyncMock,
            }));

            const { buildLocalStorage } = await import('../../data-management/local-storage-builder');
            const result = await buildLocalStorage(['store'], 'dev');

            expect(result).toEqual({
                store: {
                    'butter-skin.com': {
                        store_id: 'butter-skin.com',
                    },
                },
            });

            expect(writeFileSyncMock).toBeCalled();
        });

        it('Should build the local storage with encrypted data when it is necessary', async () => {
            jest.unstable_mockModule('node:child_process', () => ({
                spawnSync: jest.fn().mockReturnValue({
                    stdout: JSON.stringify([
                        {
                            results: [
                                {
                                    key: '1234',
                                    info: '{ "subject": "Test 2", "clientId": "dummy_uuid", "env": "dev", "key": "dummy_key" }',
                                    soft_delete: 0,
                                    created_at: '2024-01-28 23:00:11',
                                    updated_at: '2024-01-28 23:00:11',
                                },
                            ],
                        },
                    ]),
                }),
            }));

            jest.unstable_mockModule('../../crypto/encryptor.js', () => ({
                ksmEncrypt: jest.fn().mockResolvedValue({
                    data: 'data',
                    metadata: 'metadata',
                }),
            }));

            const writeFileSyncMock = jest.fn();
            jest.unstable_mockModule('node:fs', () => ({
                writeFileSync: writeFileSyncMock,
            }));

            const { buildLocalStorage } = await import('../../data-management/local-storage-builder.js');
            const result = await buildLocalStorage(['api_token'], 'dev');
            expect(result).toEqual({
                api_token: {
                    data: 'data',
                    metadata: 'metadata',
                },
            });
            expect(writeFileSyncMock).toBeCalled();
        });
    });
});
