import { getLogger } from '../utils/log.js';
import { createContext } from '../platforms/cloudflare/router.js';

const logger = getLogger('BaseDurableObject');

export class BaseDurableObject {
    #storagePut;

    constructor(state, env, ttlMs) {
        this.state = state;
        this.env = env;
        // This configuration emulates the TTL behavior. Once the time is reached, the entire durable object
        // will be discarded through the use of alarms.
        if (ttlMs) {
            this.ttlMs = parseInt(ttlMs, 10);
        }
    }

    async delete(context) {
        // TODO: CHECK POSSIBLE ISSUE HERE BECAUSE THIS IS NOT WRAPPED
        logger.info('Deleting durable object', this.state.id.toString());
        await context.storage.deleteAll();
        await context.storage.deleteAlarm();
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
        // Alarm triggered on the base class. All data must be delete, since the alarm is used for TTL behavior.
        logger.info(`Alarm triggered. Deleting data from storage.`, this.state.id.toString());
        return this.delete(context);
    }

    async fetch(request,context) {
        const url = new URL(request.url);
        const action = url.pathname;
        //TODO: REMOVE THIS IF block
        if (request.method === 'GET' && action === '/_test') {
            let { storage }= context;
            //should be a new Durable Object
            await storage.get("getTest")
            //no longer a new Durable Object
            await storage.get(["getTest"],{allowConcurrency: true})
            
            await storage.put("putKey","putValue",{noCache:true})

            await storage.put({"putKey2":"putValue2"},{noCache:true})
            
            await storage.delete("putKey",{noCache:true})
            
            await storage.delete(["putKey2"],{noCache:true})
            
            await storage.deleteAll({noCache:true})

            await storage.list({noCache:true})

            //time could be a date Object
            await storage.setAlarm(Date.now()+25)

            await storage.setAlarm(new Date(Date.now()+100))
            

            await storage.getAlarm()

            await storage.deleteAlarm()


        }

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
