import { describe, expect, it } from 'vitest';
import { getAESKey, getNewestPublicKey } from '../../../crypto/key-manager.js';

describe('Key Manager', () => {
    describe('getAESKey', () => {
        it('Should successfully retrieve latest key from environment', async () => {
            const context = {
                env: {
                    'InternalCommsKey_1672879416_4ecf3eaa-db4c-446e-b320-35d65f287183': 'EanlGjf7q/43RVsPXTDMaQb+BcBVt/xo1omMzMMhJD8=',
                    'InternalCommsKey_1672879424_df54b23b-c010-4355-b81e-a66c57af18ad': 'qrdUBoIrg4oimdchR/u+I9jRk4lUrlrEuSzbhznofbE=',
                },
            };

            const altContext = {
                env: {
                    'InternalCommsKey_1672879416_4ecf3eaa-db4c-446e-b320-35d65f287183': 'EanlGjf7q/43RVsPXTDMaQb+BcBVt/xo1omMzMMhJD8=',
                    'InternalCommsKey_1672879424_df54b23b-c010-4355-b81e-a66c57af18ad': 'qrdUBoIrg4oimdchR/u+I9jRk4lUrlrEuSzbhznofbE=',
                },
            };

            const result = await getAESKey(context);
            const result2 = await getAESKey(altContext);
            expect(result.version).toEqual('df54b23b-c010-4355-b81e-a66c57af18ad');
            expect(await crypto.subtle.exportKey('jwk', result.key)).toEqual({
                key_ops: ['encrypt', 'decrypt'],
                ext: true,
                kty: 'oct',
                k: 'qrdUBoIrg4oimdchR_u-I9jRk4lUrlrEuSzbhznofbE',
                alg: 'A256GCM',
            });

            expect(result2.version).toEqual('df54b23b-c010-4355-b81e-a66c57af18ad');
            expect(await crypto.subtle.exportKey('jwk', result2.key)).toEqual({
                key_ops: ['encrypt', 'decrypt'],
                ext: true,
                kty: 'oct',
                k: 'qrdUBoIrg4oimdchR_u-I9jRk4lUrlrEuSzbhznofbE',
                alg: 'A256GCM',
            });
        });

        it('Should successfully retrieve requested key', async () => {
            const context = {
                env: {
                    'InternalCommsKey_1672879416_4ecf3eaa-db4c-446e-b320-35d65f287183': 'EanlGjf7q/43RVsPXTDMaQb+BcBVt/xo1omMzMMhJD8=',
                    'InternalCommsKey_1672879424_df54b23b-c010-4355-b81e-a66c57af18ad': 'qrdUBoIrg4oimdchR/u+I9jRk4lUrlrEuSzbhznofbE=',
                },
            };

            const result = await getAESKey(context, undefined, '4ecf3eaa-db4c-446e-b320-35d65f287183');
            expect(result.version).toEqual('4ecf3eaa-db4c-446e-b320-35d65f287183');
            expect(await crypto.subtle.exportKey('jwk', result.key)).toEqual({
                key_ops: ['encrypt', 'decrypt'],
                ext: true,
                kty: 'oct',
                k: 'EanlGjf7q_43RVsPXTDMaQb-BcBVt_xo1omMzMMhJD8',
                alg: 'A256GCM',
            });
        });

        it('Should throw error if specified key is not found', async () => {
            const context = {
                env: {
                    'InternalCommsKey_1672879416_4ecf3eaa-db4c-446e-b320-35d65f287183': 'EanlGjf7q/43RVsPXTDMaQb+BcBVt/xo1omMzMMhJD8=',
                    'InternalCommsKey_1672879424_df54b23b-c010-4355-b81e-a66c57af18ad': 'qrdUBoIrg4oimdchR/u+I9jRk4lUrlrEuSzbhznofbE=',
                },
            };

            await expect(getAESKey(context, '139a01bc-b7d7-4324-a6f0-c072df15d4ae')).rejects.toEqual({
                code: 409,
                description: 'The key used for encryption in this request does not exist or is no longer valid.',
                error: 'InvalidKey',
            });
        });
    });

    describe('getNewestPublicKey', () => {
        it('Should successfully retrieve latest key from environment', async () => {
            const context = {
                env: {
                    'PublicKey_1672879416_4ecf3eaa-db4c-446e-b320-35d65f287183':
                        '{"PEM": "pem1", "RSA": "rsa1", "JWK": { "kid": "4ecf3eaa-db4c-446e-b320-35d65f287183" }}',
                    'PublicKey_1672879424_df54b23b-c010-4355-b81e-a66c57af18ad':
                        '{"PEM": "pem2", "RSA": "rsa2", "JWK": { "kid": "df54b23b-c010-4355-b81e-a66c57af18ad" }}',
                },
            };

            const result = await getNewestPublicKey(context, 'PublicKey');
            expect(result.id).toEqual('df54b23b-c010-4355-b81e-a66c57af18ad');
            expect(result.data).toEqual({ kid: 'df54b23b-c010-4355-b81e-a66c57af18ad' });
        });
    });
});
