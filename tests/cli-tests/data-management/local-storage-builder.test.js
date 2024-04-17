import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../crypto/encryptor.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('node:fs', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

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

            const childProcessMock = await import('node:child_process');
            vi.spyOn(childProcessMock, 'spawnSync').mockReturnValue({
                stdout: JSON.stringify({ error }),
            });

            const { buildLocalStorage } = await import('../../../data-management/local-storage-builder');
            await expect(buildLocalStorage(['storesss'], 'dev')).rejects.toEqual(
                new Error('Getting data from D1 failed for table storesss'),
            );
        });

        it('Should build the local storage file from D1 database', async () => {
            const childProcessMock = await import('node:child_process');
            vi.spyOn(childProcessMock, 'spawnSync').mockReturnValue({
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
            });

            const fsMock = await import('node:fs');
            fsMock.writeFileSync = vi.fn();

            const { buildLocalStorage } = await import('../../../data-management/local-storage-builder');
            const result = await buildLocalStorage(['store'], 'dev');

            expect(result).toEqual({
                store: {
                    'butter-skin.com': {
                        store_id: 'butter-skin.com',
                    },
                },
            });

            expect(fsMock.writeFileSync).toBeCalled();
        });

        it('Should build the local storage with encrypted data when it is necessary', async () => {
            const childProcessMock = await import('node:child_process');
            vi.spyOn(childProcessMock, 'spawnSync').mockReturnValue({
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
            });

            const encryptorMock = await import('../../../crypto/encryptor.js');
            encryptorMock.ksmEncrypt = vi.fn().mockResolvedValue({
                data: 'data',
                metadata: 'metadata',
            });

            const fsMock = await import('node:fs');
            fsMock.writeFileSync = vi.fn();

            const { buildLocalStorage } = await import('../../../data-management/local-storage-builder.js');
            const result = await buildLocalStorage(['api_token'], 'dev');
            expect(result).toEqual({
                api_token: {
                    data: 'data',
                    metadata: 'metadata',
                },
            });
            expect(fsMock.writeFileSync).toBeCalled();
        });
    });
});
