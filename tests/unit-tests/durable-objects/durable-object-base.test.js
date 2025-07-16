import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../utils/log.js', () => ({
    getLogger: vi.fn(() => ({
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
    })),
}));

import { BaseDurableObject } from '../../../durable-objects/durable-object-base.js';

// Insert DurableObject stub to bypass type checking
vi.mock('cloudflare:workers', () => ({
    DurableObject: class {
        constructor(state, env) {
            this.state = state;
            this.env = env;
        }
    },
}));

describe('BaseDurableObject', () => {
    let mockCtx;
    let mockEnv;
    let mockStorage;
    let baseDO;

    beforeEach(() => {
        // Reset all mocks before each test
        vi.clearAllMocks();

        // Create proper mock context that mimics Cloudflare's DurableObjectState
        mockCtx = {
            id: {
                toString: () => 'test-durable-object-id',
            },
            storage: {
                deleteAll: vi.fn().mockResolvedValue(undefined),
                deleteAlarm: vi.fn().mockResolvedValue(undefined),
                setAlarm: vi.fn().mockResolvedValue(undefined),
                list: vi.fn().mockResolvedValue(new Map()),
                put: vi.fn().mockResolvedValue(undefined),
                get: vi.fn().mockResolvedValue(null),
                delete: vi.fn().mockResolvedValue(true),
            },
        };

        mockEnv = {
            TEST_ENV: 'test',
        };

        mockStorage = mockCtx.storage;
    });

    describe('Constructor', () => {
        it('should initialize with basic ttlMs', () => {
            const ttlMs = 7200000; // 2 hours
            baseDO = new BaseDurableObject(mockCtx, mockEnv, ttlMs);

            expect(baseDO.ctx).toBe(mockCtx);
            expect(baseDO.env).toBe(mockEnv);
            expect(baseDO.ttlMs).toBe(7200000);
            expect(baseDO.tableTtlConfig).toBeUndefined();
        });

        it('should initialize with table-specific TTL config', () => {
            const ttlMs = 7200000;
            const tableTtlConfig = {
                sessions: 604800000, // 7 days
                cache: 3600000, // 1 hour
            };

            baseDO = new BaseDurableObject(mockCtx, mockEnv, ttlMs, tableTtlConfig);

            expect(baseDO.ttlMs).toBe(7200000);
            expect(baseDO.tableTtlConfig).toEqual(tableTtlConfig);
        });

        it('should not set tableTtlConfig if empty object provided', () => {
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, {});

            expect(baseDO.tableTtlConfig).toBeUndefined();
        });

        it('should parse ttlMs as integer', () => {
            baseDO = new BaseDurableObject(mockCtx, mockEnv, '3600000');

            expect(baseDO.ttlMs).toBe(3600000);
            expect(typeof baseDO.ttlMs).toBe('number');
        });
    });

    describe('updateTableTtlAlarms', () => {
        beforeEach(() => {
            const tableTtlConfig = {
                sessions: 7200000, // 2 hours
                cache: 3600000, // 1 hour
                logs: 1800000, // 30 minutes
            };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);
        });

        it('should do nothing if no tableTtlConfig is set', async () => {
            const doWithoutConfig = new BaseDurableObject(mockCtx, mockEnv);

            await doWithoutConfig.updateTableTtlAlarms(mockCtx);

            expect(mockStorage.setAlarm).not.toHaveBeenCalled();
        });

        it('should set alarm for earliest expiry time', async () => {
            const mockNow = 1640995200000; // Fixed timestamp
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            await baseDO.updateTableTtlAlarms(mockCtx);

            // Should set alarm for 30 minutes from now (logs table has shortest TTL)
            expect(mockStorage.setAlarm).toHaveBeenCalledWith(mockNow + 1800000);
        });

        it('should ignore tables with zero or negative TTL', async () => {
            const tableTtlConfig = {
                sessions: 3600000, // 1 hour
                cache: 0, // No TTL
                logs: -1, // Invalid TTL
            };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);

            const mockNow = 1640995200000;
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            await baseDO.updateTableTtlAlarms(mockCtx);

            // Should only consider sessions table
            expect(mockStorage.setAlarm).toHaveBeenCalledWith(mockNow + 3600000);
        });

        it('should not set alarm if all tables have invalid TTL', async () => {
            const tableTtlConfig = {
                cache: 0,
                logs: -1,
            };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);

            await baseDO.updateTableTtlAlarms(mockCtx);

            expect(mockStorage.setAlarm).not.toHaveBeenCalled();
        });
    });

    describe('processTableExpiry', () => {
        let mockSql;

        beforeEach(() => {
            const tableTtlConfig = {
                sessions: 604800000, // 7 days
                cache: 3600000, // 1 hour
            };

            mockSql = {
                exec: vi.fn(),
            };

            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);
            baseDO.sql = mockSql;
            baseDO.updateTableTtlAlarms = vi.fn().mockResolvedValue(undefined);
        });

        it('should do nothing if no tableTtlConfig is set', async () => {
            const doWithoutConfig = new BaseDurableObject(mockCtx, mockEnv);

            await doWithoutConfig.processTableExpiry(mockCtx);

            expect(mockSql.exec).not.toHaveBeenCalled();
        });

        it('should do nothing if no sql property is set', async () => {
            baseDO.sql = null;

            await baseDO.processTableExpiry(mockCtx);

            expect(mockSql.exec).not.toHaveBeenCalled();
        });

        it('should delete expired records for each table', async () => {
            const mockNow = 1640995200000; // Fixed timestamp
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            const mockResult = { changes: 3 };
            mockSql.exec.mockReturnValue(mockResult);

            await baseDO.processTableExpiry(mockCtx);

            // Should delete from sessions table (7 days ago)
            const sessionsCutoff = new Date(mockNow - 604800000).toISOString();
            expect(mockSql.exec).toHaveBeenCalledWith('DELETE FROM sessions WHERE updated_at < ?', sessionsCutoff);

            // Should delete from cache table (1 hour ago)
            const cacheCutoff = new Date(mockNow - 3600000).toISOString();
            expect(mockSql.exec).toHaveBeenCalledWith('DELETE FROM cache WHERE updated_at < ?', cacheCutoff);

            expect(baseDO.updateTableTtlAlarms).toHaveBeenCalledWith(mockCtx);
        });

        it('should handle SQL execution errors gracefully', async () => {
            const mockNow = 1640995200000;
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            // Mock SQL error
            mockSql.exec.mockImplementation(() => {
                throw new Error('SQL execution failed');
            });

            // Should not throw error
            await expect(baseDO.processTableExpiry(mockCtx)).resolves.toBeUndefined();

            // Should still try to update alarms even after SQL error
            expect(baseDO.updateTableTtlAlarms).toHaveBeenCalledWith(mockCtx);
        });

        it('should skip tables with zero or negative TTL', async () => {
            const tableTtlConfig = {
                sessions: 3600000, // 1 hour (valid)
                cache: 0, // No TTL (invalid)
                logs: -1, // Negative TTL (invalid)
            };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);
            baseDO.sql = mockSql;
            baseDO.updateTableTtlAlarms = vi.fn().mockResolvedValue(undefined);

            await baseDO.processTableExpiry(mockCtx);

            // Should only execute delete for sessions table
            expect(mockSql.exec).toHaveBeenCalledTimes(1);
            expect(mockSql.exec).toHaveBeenCalledWith('DELETE FROM sessions WHERE updated_at < ?', expect.any(String));
        });

        it('should call updateTableTtlAlarms after processing', async () => {
            await baseDO.processTableExpiry(mockCtx);

            expect(baseDO.updateTableTtlAlarms).toHaveBeenCalledWith(mockCtx);
        });
    });

    describe('alarm handler', () => {
        it('should handle whole-DO TTL when ttlMs is set', async () => {
            baseDO = new BaseDurableObject(mockCtx, mockEnv, 3600000);
            baseDO.delete = vi.fn().mockResolvedValue(undefined);

            await baseDO.alarm(mockCtx);

            expect(baseDO.delete).toHaveBeenCalledWith(mockCtx);
        });

        it('should handle table-specific TTL when tableTtlConfig is set', async () => {
            const tableTtlConfig = { sessions: 3600000 };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);
            baseDO.processTableExpiry = vi.fn().mockResolvedValue(undefined);

            await baseDO.alarm(mockCtx);

            expect(baseDO.processTableExpiry).toHaveBeenCalledWith(mockCtx);
        });

        it('should prioritize whole-DO TTL over table TTL', async () => {
            const tableTtlConfig = { sessions: 3600000 };
            baseDO = new BaseDurableObject(mockCtx, mockEnv, 7200000, tableTtlConfig);
            baseDO.delete = vi.fn().mockResolvedValue(undefined);
            baseDO.processTableExpiry = vi.fn().mockResolvedValue(undefined);

            await baseDO.alarm(mockCtx);

            expect(baseDO.delete).toHaveBeenCalledWith(mockCtx);
            expect(baseDO.processTableExpiry).not.toHaveBeenCalled();
        });

        it('should handle alarm when no TTL configuration is found without throwing', async () => {
            baseDO = new BaseDurableObject(mockCtx, mockEnv); // No TTL config

            await expect(baseDO.alarm(mockCtx)).resolves.toBeUndefined();
        });
    });

    describe('Core Methods', () => {
        beforeEach(() => {
            baseDO = new BaseDurableObject(mockCtx, mockEnv);
        });

        it('should delete all storage and alarms', async () => {
            await baseDO.delete(mockCtx);

            expect(mockStorage.deleteAll).toHaveBeenCalled();
            expect(mockStorage.deleteAlarm).toHaveBeenCalled();
        });

        it('should export storage as object', async () => {
            const testData = new Map([
                ['key1', 'value1'],
                ['key2', { nested: 'value2' }],
            ]);
            mockStorage.list.mockResolvedValue(testData);

            const result = await baseDO.export(mockCtx);

            expect(result).toEqual({
                key1: 'value1',
                key2: { nested: 'value2' },
            });
        });

        it('should import data to storage', async () => {
            const importData = {
                key1: 'value1',
                key2: { nested: 'value2' },
            };

            await baseDO.import(mockCtx, importData);

            expect(mockStorage.put).toHaveBeenCalledWith('key1', 'value1');
            expect(mockStorage.put).toHaveBeenCalledWith('key2', { nested: 'value2' });
        });

        it('should handle export request', async () => {
            baseDO.export = vi.fn().mockResolvedValue({ test: 'data' });

            const request = new Request('http://example.com/_export', {
                method: 'GET',
            });

            const response = await baseDO.fetch(request, mockCtx);
            const result = await response.json();

            expect(result).toEqual({ test: 'data' });
            expect(baseDO.export).toHaveBeenCalledWith(mockCtx);
        });

        it('should handle import request', async () => {
            const importData = { key: 'value' };

            const request = new Request('http://example.com/_import', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(importData),
            });

            const response = await baseDO.fetch(request, mockCtx);

            expect(response).toBeInstanceOf(Response);
            expect(response.ok).toBe(true);

            // Verify storage interactions occurred
            expect(mockStorage.put).toHaveBeenCalledWith('key', 'value');
        });

        it('should handle delete request', async () => {
            baseDO.delete = vi.fn().mockResolvedValue(undefined);

            const request = new Request('http://example.com/_delete', {
                method: 'DELETE',
            });

            const response = await baseDO.fetch(request, mockCtx);

            expect(response.ok).toBe(true);
            expect(baseDO.delete).toHaveBeenCalledWith(mockCtx);
        });

        it('should throw error for unsupported actions', async () => {
            const request = new Request('http://example.com/unsupported', { method: 'GET' });

            await expect(baseDO.fetch(request, mockCtx)).rejects.toThrow('Action not supported');
        });
    });

    describe('Integration with Table TTL', () => {
        it('should work end-to-end with table TTL configuration', async () => {
            const tableTtlConfig = {
                sessions: 3600000, // 1 hour
                cache: 1800000, // 30 minutes
            };

            const mockSql = {
                exec: vi.fn().mockImplementation(() => ({ changes: 2 })),
            };

            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);
            baseDO.sql = mockSql;

            const mockNow = 1640995200000;
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            // Test alarm setup
            await baseDO.updateTableTtlAlarms(mockCtx);
            expect(mockStorage.setAlarm).toHaveBeenCalledWith(mockNow + 1800000); // Earliest alarm

            // Test expiry processing
            await baseDO.processTableExpiry(mockCtx);

            // Should delete from both tables
            expect(mockSql.exec).toHaveBeenCalledWith('DELETE FROM sessions WHERE updated_at < ?', new Date(mockNow - 3600000).toISOString());
            expect(mockSql.exec).toHaveBeenCalledWith('DELETE FROM cache WHERE updated_at < ?', new Date(mockNow - 1800000).toISOString());

            // Test alarm handler
            baseDO.processTableExpiry = vi.fn().mockResolvedValue(undefined);
            await baseDO.alarm(mockCtx);
            expect(baseDO.processTableExpiry).toHaveBeenCalledWith(mockCtx);
        });

        it('should handle mixed TTL scenarios correctly', async () => {
            const tableTtlConfig = {
                valid_table: 3600000,
                zero_ttl: 0,
                negative_ttl: -1,
            };

            baseDO = new BaseDurableObject(mockCtx, mockEnv, null, tableTtlConfig);

            const mockNow = 1640995200000;
            vi.spyOn(Date, 'now').mockReturnValue(mockNow);

            await baseDO.updateTableTtlAlarms(mockCtx);

            // Should only set alarm for valid table
            expect(mockStorage.setAlarm).toHaveBeenCalledWith(mockNow + 3600000);
        });
    });
});
