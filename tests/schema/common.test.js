import { uuid, email, isoDate, uri } from '../../schema/common.js';
import { validate } from '../../schema/definitions.js';

describe('Common schema constructs', () => {
    describe('uuid', () => {
        it.concurrent('Should correctly accept lowercase UUID', async () => {
            const [error, value] = validate('8d847d15-87b8-4598-bd5a-36c9535702de', uuid());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('8d847d15-87b8-4598-bd5a-36c9535702de');
        });

        it.concurrent('Should correctly accept uppercase UUID', async () => {
            const [error, value] = validate('EF3105B8-6CE2-42DF-AA8B-2BADE923DCF8', uuid());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('EF3105B8-6CE2-42DF-AA8B-2BADE923DCF8');
        });

        it.concurrent('Should reject non uuid values', async () => {
            const [error] = validate('123', uuid());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `UUID`, but received: `"123"`');
        });
    });

    describe('email', () => {
        it.concurrent('Should correctly accept email addresses', async () => {
            const [error, value] = validate('testing@email.com', email());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('testing@email.com');
        });

        it.concurrent('Should reject malformed email addresses', async () => {
            const [error] = validate('@email', email());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `e-mail`, but received: `"@email"`');
        });

        it.concurrent('Should reject malformed email addresses', async () => {
            const [error] = validate('testingemail.com', email());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `e-mail`, but received: `"testingemail.com"`');
        });
    });

    describe('isoDate', () => {
        it.concurrent('Should correctly accept ISO8601 dates', async () => {
            const [error, value] = validate('2017-08-26T16:31:02.349Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31:02.349Z');
        });

        it.concurrent('Should correctly accept ISO8601 dates without milliseconds', async () => {
            const [error, value] = validate('2017-08-26T16:31:02Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31:02Z');
        });

        it.concurrent('Should correctly accept ISO8601 dates without seconds', async () => {
            const [error, value] = validate('2017-08-26T16:31Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31Z');
        });

        it.concurrent('Should reject malformed dates', async () => {
            const [error] = validate('-08-26T16:31:02.349Z', isoDate());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `ISO8601Date`, but received: `"-08-26T16:31:02.349Z"`');
        });
    });

    describe('uri', () => {
        it.concurrent('Should correctly accept url format', async () => {
            const [error, value] = validate('https://url.com/testing', uri());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('https://url.com/testing');
        });

        it.concurrent('Should reject malformed dates', async () => {
            const [error] = validate('notaurl', uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `"notaurl"`');
        });
    });
});
