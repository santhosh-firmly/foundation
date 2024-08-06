import { getLogger } from 'foundation/utils/log.js';
import { createContext } from 'foundation/platforms/cloudflare/router.js';
const CREATED_DATE = 'created_dt';
const UPDATED_DATE = 'update_dt';

const logger = getLogger('BaseDurableObject');

export class BaseDurableObject {
    #storagePut;

    constructor(state, env, ttlMs) {
        console.log(ttlMs)
        this.state = state;
        this.env = env;
        /*TODO: SEE WHAT HERE CAN BE MOVED/UNCOMMENTED*/
        // This configuration emulates the TTL behavior. Once the time is reached, the entire durable object
        // will be discarded through the use of alarms.
        if (ttlMs) {
            this.ttlMs = parseInt(ttlMs, 10);
        }

        // The original storage put function is saved as private.
        //this.#storagePut = context.storage.put.bind(context.storage);

        // The put function is wrapped in order to update the
        // update date values.
        /*context.storage.put = new Proxy(context.storage.put, {
            apply: async (storage, thisArg, args) => {
                const currentTimestamp = new Date().toISOString();
                if (!(await context.storage.get(CREATED_DATE))) {
                    logger.info('New durable object created', this.state.id.toString());
                    this.#storagePut(CREATED_DATE, currentTimestamp);
                }

                logger.info('Durable object modified', this.state.id.toString());
                this.#storagePut(UPDATED_DATE, currentTimestamp);

                

                return Reflect.apply(storage, thisArg, args);
            },
        });*/
    }

    async delete() {
        //TODO: CHECK POSSIBLE ISSUE HERE BECAUSE THIS IS NOT WRAPPED
        logger.info('Deleting durable object', this.state.id.toString());
        await this.state.storage.deleteAll();
        await this.state.storage.deleteAlarm();
    }

    async export(context) {
        // TODO: Make the import use a stream. It is not an issue for small durable objects.
        return Object.fromEntries(await context.storage.list({ reverse: true }));
    }

    async import(context,inputData) {
        // TODO: Make the import use a stream. It is not an issue for small durable objects.
        const entries = Object.entries(inputData);
        //OLD TRACES TODO: REMOVE
        //logger.info(`Importing ${entries.length} records.`, this.state.id.toString());
        //const currentTimestamp = new Date().toISOString();
        //this.#storagePut(CREATED_DATE, currentTimestamp);
        //this.#storagePut(UPDATED_DATE, currentTimestamp);

        for (const [key, value] of entries) {
            context.storage.put(key, value)
        }
        return new Response();
    }

    async alarm() {
        //this alarm handler can be implemented by all children of this class,
        //the wrapper will add an alarmHandler
        console.log("alarm")
        if (this.alarmHandler) {
            console.log("am here")
            const context = await createContext(null, this.env, this.state);
            await this.alarmHandler(context);
        }
        // Alarm triggered on the base class. All data must be delete, since the alarm is used for TTL behavior.
        logger.info(`Alarm triggered. Deleting data from storage.`, this.state.id.toString());
        return this.delete();
    }

    async fetch(context, request) {
        const url = new URL(request.url);
        const action = url.pathname;
        console.log(request)
        if (request.method === 'GET' && action === '/_export') {
            return new Response(JSON.stringify(await this.export(context)));
        }

        if (request.method === 'PUT' && action === '/_import') {
            return this.import(context,await request.json());
        }

        if (request.method === 'DELETE' && action === '/_delete') {
            await this.delete();
            return new Response();
        }

        throw new Error('Action not supported');
    }
}
