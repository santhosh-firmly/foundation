import nock from 'nock';

afterEach(() => {
    if (!nock.isDone()) {
        nock.cleanAll();
        throw new Error('Not all nock interceptors were used!');
    }

    nock.cleanAll();
});
