import { describe, expect, it, vi } from 'vitest';
import {
    wrapDurableObject,
    cloudflareDurableObjectWrapper,
} from '../../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';
import { contextStore } from '../../../../../server/stores.js';

describe('Durable Objects Accessor Wrapper', () => {
    it('Should wrap the idFromName and get functions and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalDO = {
            get: vi.fn().mockReturnValue({ fetch: vi.fn() }),
            idFromName: vi.fn().mockReturnValue({ toString: () => 'id', name: 'name' }),
        };
        const wrappedAccessor = wrapDurableObject(tracer, 'doName', originalDO);
        const id = wrappedAccessor.idFromName('foo');
        const obj = await wrappedAccessor.get(id);
        await obj.fetch(new Request('http://someUrl'));

        expect(originalDO.idFromName).toHaveBeenCalledTimes(1);
        expect(originalDO.idFromName).toHaveBeenCalledWith('foo');
        expect(spans[0].addData).toHaveBeenCalledWith({ durable_object: { id: 'id', name: 'name' } });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});

// TODO: Finish durable objects class metrics wrapper
describe('Durable Objects Class Wrapper', () => {
    it('Should wrap the Durable Objects class and instrument the fetch method', async () => {
        const spans = [];
        const mockCtx = {
            tracer: createTracerMock(spans),
        };
        //we need a class that has the following
        /*
         * a fetch method
         * a this.storage that has a
         *   get
         *   put
         *   delete
         *   deleteAll
         *   list
         *   getAlarm
         *   setAlarm
         *   deleteAlarm
         *  TODO: implement transaction and sync as well
         */
        let fakeStorage = {
            get: vi.fn(),
            put: vi.fn(),
            delete: vi.fn(),
            deleteAll: vi.fn(),
            list: vi.fn(),
            getAlarm: vi.fn(),
            setAlarm: vi.fn(),
            deleteAlarm: vi.fn(),
        };
        class fakeDO {
            constructor(state, env) {
                this.state = {};
                this.state.storage = fakeStorage;
            }
            async fetch(request) {
                await this.state.storage.get(request);
            }
        }
        let config = {
            apiKey: 'NotAPIKey',
            dataset: 'NotDataSet',
        };
        let wrappedFakeDO = cloudflareDurableObjectWrapper(config, fakeDO, 'fakeDOTest');
        contextStore.run(mockCtx, async () => {
            let instance = new wrappedFakeDO({}, {});
            await instance.fetch({});
        });
        console.log(spans);
    });
});
