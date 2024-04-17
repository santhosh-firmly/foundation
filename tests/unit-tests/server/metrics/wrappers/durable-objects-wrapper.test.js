import { describe, expect, it, vi } from 'vitest';
import {
    wrapDurableObject,
    cloudflareDurableObjectWrapper,
} from '../../../../../server/metrics/honeycomb/wrappers/durable-objects-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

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
describe.skip('Durable Objects Class Wrapper', () => {
    it('Should wrap the Durable Objects class and instrument the fetch method', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        class DO {
            fetch(request) {}
        }

        const originalDO = new DO();
        const fetchSpy = vi.spyOn(originalDO, 'fetch');
        const wrappedAccessor = cloudflareDurableObjectWrapper({}, DO, 'doName');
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
