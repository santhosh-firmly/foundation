function SQLBind(stmt, params) {
    let bindings = [];
    if (!Array.isArray(params)) {
        bindings = [params];
    } else {
        bindings = params;
    }
    let boundStmt = '';
    let i = 0;
    while (i < stmt.length) {
        if (stmt[i] === `?` && i + 1 < stmt.length && !Number.isNaN(stmt[i + 1])) {
            let j = i + 1;
            while (j < stmt.length && !Number.isNaN(stmt[j])) {
                j++;
            }
            const index = parseInt(stmt.slice(i + 1, j), 10) - 1;
            if (index < 0 || index >= bindings.length) {
                throw new Error(`No bindings found for placeholder ?${index + 1}`);
            }
            const value = bindings[index];
            boundStmt += value;
            i = j;
        } else {
            boundStmt += stmt[i];
            i++;
        }
    }
    return boundStmt;
}
function wrapD1PreparedStatement(tracer, D1Name, D1PreparedStatement, stmt) {
    if (D1PreparedStatement) {
        return new Proxy(D1PreparedStatement, {
            get: (target, prop, reciever) => {
                const method = target.get(target, prop, reciever);
                // all and prop both return meta ans success as parts of the response package so we can use the same code for both.
                if (prop === 'all' || prop === 'run') {
                    return new Proxy(method, {
                        apply: async (target2, thisArg, argumentsList) => {
                            const childSpan = tracer.startChildSpan(`d1_${D1Name}`, `${stmt}`);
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
                                let data = Object.assign({},meta)
                                data.success = success;
                                if (prop === 'all') {
                                    data.results_length = results ? results.length : 0;
                                }
                                if (success) {
                                    childSpan.log('Successfully Recieved Response');
                                    childSpan.addData(data);
                                } else {
                                    childSpan.log('Unsuccessful Request');
                                    if (meta) {
                                        childSpan.addData(data);
                                    }
                                    tracer.setError(new Error('Unsuccessful Request to D1'))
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
                        },
                    });
                }
                if (prop === 'bind') {
                    return new Proxy(method, {
                        apply: (target2, thisArg, argumentsList) => {
                            const boundD1stmt = Reflect.apply(target2, thisArg, argumentsList);
                            return wrapD1PreparedStatement(tracer, D1Name, boundD1stmt, SQLBind(stmt, argumentsList));
                        },
                    });
                }
                // not a valid method for D1PreparedStatement
                return method;
            },
        });
    }
    return null;
}

export function wrapD1(tracer, D1Name, D1) {
    return new Proxy(
        /* Proxy Target */ D1,
        /* Proxy Handler */ {
            // because we are only using D1.prepare in foundation/data-management/strategies/d1.js
            // I am assuming that this is the only way we are accessing the D1 database
            get: (target, prop, reciever) => {
                const method = target.get(target, prop, reciever);
                // Method is a functionObject
                // TODO add support for DB.EXEC,DUMP,and BATCH

                if (prop === 'prepare') {
                    return new Proxy(method, {
                        apply: (target2, thisArg, argumentsList) => {
                            // TODO check if I need a try catch here!
                            const preparedStatement = Reflect.apply(target2, thisArg, argumentsList);
                            // preparedStatement is a D1PreparedStatement obj
                            return wrapD1PreparedStatement(tracer, D1Name, preparedStatement, argumentsList[0]);
                        },
                    });
                }
                // this means that the method was not defined
                return method;
            },
        },
    );
}
// NOT WORKING
// TODO FIX!
