import { DurableObject } from 'cloudflare:workers';

import { getLogger } from '../utils/log.js';

const logger = getLogger('BaseDurableObject');

export class BaseDurableObject extends DurableObject {
    constructor(ctx, env, ttlMs, tableTtlConfig) {
        super(ctx, env);

        this.ctx = ctx;
        this.env = env;
        // This configuration emulates the TTL behavior. Once the time is reached, the entire durable object
        // will be discarded through the use of alarms.
        if (ttlMs) {
            this.ttlMs = parseInt(ttlMs, 10);
        }

        // Table-specific TTL configuration
        // Format: { tableName: ttlMs, ... }
        if (tableTtlConfig && Object.keys(tableTtlConfig).length > 0) {
            this.tableTtlConfig = tableTtlConfig;
        }
    }

    async delete(context) {
        // TODO: CHECK POSSIBLE ISSUE HERE BECAUSE THIS IS NOT WRAPPED
        logger.info('Deleting durable object', this.ctx.id.toString());
        await context.storage.deleteAll();
        await context.storage.deleteAlarm();
    }

    /**
     * Sets or updates table TTL alarms based on table activity.
     * Should be called after any table modification to ensure proper expiry scheduling.
     * @param {Object} context - The request context
     */
    async updateTableTtlAlarms(context) {
        if (!this.tableTtlConfig) {
            return;
        }

        // Calculate the earliest expiry time across all tables
        let earliestExpiry = null;

        for (const [, ttlMs] of Object.entries(this.tableTtlConfig)) {
            if (ttlMs && ttlMs > 0) {
                const tableExpiry = Date.now() + ttlMs;
                if (!earliestExpiry || tableExpiry < earliestExpiry) {
                    earliestExpiry = tableExpiry;
                }
            }
        }

        if (earliestExpiry) {
            // Set alarm for the earliest table expiry
            // This will be reset on each table activity to extend TTL based on latest activity
            await context.storage.setAlarm(earliestExpiry);
        }
    }

    /**
     * Processes table-specific expiry by deleting records older than their configured TTL.
     * Override this method in subclasses to implement table-specific deletion logic.
     * @param {Object} context - The request context
     */
    async processTableExpiry(context) {
        if (!this.tableTtlConfig || !this.sql) {
            return;
        }

        for (const [tableName, ttlMs] of Object.entries(this.tableTtlConfig)) {
            if (ttlMs && ttlMs > 0) {
                const cutoffTime = new Date(Date.now() - ttlMs).toISOString();

                try {
                    // Delete expired records for this table based on last activity (updated_at)
                    const result = this.sql.exec(`DELETE FROM ${tableName} WHERE updated_at < ?`, cutoffTime);

                    if (result.changes > 0) {
                        logger.info('processTableExpiry', `Expired ${result.changes} records from ${tableName}`, {
                            tableName,
                            cutoffTime,
                            deletedCount: result.changes,
                        });
                    }
                } catch (err) {
                    logger.error('processTableExpiry', `Error expiring records from ${tableName}`, {
                        tableName,
                        cutoffTime,
                        error: err.message,
                    });
                }
            }
        }

        // Schedule next cleanup if there are more records that might expire
        await this.updateTableTtlAlarms(context);
    }

    async export(context) {
        // TODO: Make the import use a stream. It is not an issue for small durable objects.
        return Object.fromEntries(await context.storage.list({ reverse: true }));
    }

    async import(context, inputData) {
        // TODO: Make the import use a stream. It is not an issue for small durable objects.
        const entries = Object.entries(inputData);

        for (const [key, value] of entries) {
            context.storage.put(key, value);
        }
        return new Response();
    }

    async alarm(context) {
        // Handle whole-DO TTL (existing behavior)
        if (this.ttlMs) {
            logger.info('alarm', 'Whole-DO TTL triggered. Deleting all data from storage.', { doId: this.ctx.id.toString() });
            return this.delete(context);
        }

        // Handle table-specific TTL (new behavior)
        if (this.tableTtlConfig) {
            logger.info('alarm', 'Table TTL triggered. Processing selective table expiry.', { doId: this.ctx.id.toString() });
            return this.processTableExpiry(context);
        }

        // No TTL configured - should not happen, but log for debugging
        logger.warn('alarm', 'Alarm triggered but no TTL configuration found.', { doId: this.ctx.id.toString() });
    }

    async fetch(request, context) {
        const url = new URL(request.url);
        const action = url.pathname;
        if (request.method === 'GET' && action === '/_export') {
            return new Response(JSON.stringify(await this.export(context)));
        }

        if (request.method === 'PUT' && action === '/_import') {
            return this.import(context, await request.json());
        }

        if (request.method === 'DELETE' && action === '/_delete') {
            await this.delete(context);
            return new Response();
        }

        throw new Error('Action not supported');
    }
}
