function interceptD1Exec(tracer, D1Name, propName, stmt) {
    return async (target2, thisArg, argumentsList) => {
        const childSpan = tracer.startChildSpan(`d1_${D1Name}`, `D1`);
        try {
            const response = await Reflect.apply(target2, thisArg, argumentsList);
            /*
             *Reflect should return the following
             *{
             *   results: array | null, // [] if empty, or null if it does not apply
             *   success: boolean, // true if the operation was successful, false otherwise
             *   meta: {
             *       duration: number, // duration of the operation in milliseconds
             *       rows_read: number, // the number of rows read (scanned) by this query
             *       rows_written: number // the number of rows written by this query
             *   }
             *}
             */
            // add the data to our tracer
            const { results, success, meta } = response;
            const data = { sql: { ...meta, type: 'd1' } };
            data.sql.query = stmt;
            data.sql.success = success;
            if (propName === 'all') {
                data.sql.results_length = results ? results.length : 0;
            }
            if (success) {
                childSpan.log('Successfully Recieved Response');
                childSpan.addData(data);
            } else {
                childSpan.log('Unsuccessful Request');
                if (meta) {
                    childSpan.addData(data);
                }
                tracer.setError(new Error('Unsuccessful Request to D1'));
            }
            return response;
        } catch (e) {
            // add exception
            tracer.setError(e);
            childSpan.log('Exception Thrown');
            throw e;
        } finally {
            childSpan.finish();
        }
    };
}

function wrapD1PreparedStatement(tracer, D1Name, D1PreparedStatement, stmt) {
    if (D1PreparedStatement) {
        return new Proxy(D1PreparedStatement, {
            get: (target, prop, reciever) => {
                const method = Reflect.get(target, prop, reciever);
                // all and prop both return meta and success as parts of the response package so we can use the same code for both.
                switch (prop) {
                    case 'all':
                    case 'run':
                        return new Proxy(method, {
                            apply: interceptD1Exec(tracer, D1Name, prop, stmt),
                        });
                    case 'bind':
                        return new Proxy(method, {
                            apply: (target2, thisArg, argumentsList) => {
                                const boundD1stmt = Reflect.apply(target2, thisArg, argumentsList);
                                return wrapD1PreparedStatement(tracer, D1Name, boundD1stmt, stmt);
                            },
                        });
                    default:
                        // not a valid method for D1PreparedStatement
                        return method;
                }
            },
        });
    }
    return null;
}

export function wrapD1(tracer, D1Name, D1) {
    return new Proxy(D1, {
        get: (target, prop, reciever) => {
            const method = Reflect.get(target, prop, reciever);
            // Method is a functionObject
            // TODO add support for DB.EXEC,DUMP,and BATCH

            if (prop === 'prepare') {
                return new Proxy(method, {
                    apply: (target2, thisArg, argumentsList) => {
                        const preparedStatement = Reflect.apply(target2, thisArg, argumentsList);
                        // preparedStatement is a D1PreparedStatement obj
                        return wrapD1PreparedStatement(tracer, D1Name, preparedStatement, argumentsList[0]);
                    },
                });
            }
            // this means that the method was not defined
            return method;
        },
    });
}
