export function WrapD1(tracer, D1Name, D1) {
    return new Proxy(
        /* Proxy Target */ D1,
        /* Proxy Handler */ {
            // because we are only using D1.prepare in foundation/data-management/strategies/d1.js
            // I am assuming that this is the only way we are accessing the D1 databases
            // TODO : doubleCheck this
            // TODO : Do I log the started asking for request here or let it be handeled with the logger as it is currently?
            prepare: (query) => {
                // D1.prepare returns a stmt which when called with the method all returns the actual data that we are looking for
                // get the actual response
                // Reflect could throw a exception?
                const unboundstmt = Reflect.apply(query);
                return new Proxy(unboundstmt, {
                    bind: (...bindings) => {
                        const stmt = Reflect.bind(...bindings);
                        return new Proxy(stmt, {
                            all: async () => {
                                const childSpan = tracer.startChildSpan(D1Name, `D1 ${stmt}`);
                                try {
                                    const response = await Reflect.all();
                                    /*
                                     *Reflect.all should return the following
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
                                    const { success, meta } = response;
                                    if (success) {
                                        childSpan.log('Successfully Recieved Response');
                                        childSpan.addData(meta);
                                    } else {
                                        childSpan.log('Unsuccessful Request');
                                    }
                                    return response;
                                } catch (e) {
                                    // add exception
                                    childSpan.log('Exception Thrown');
                                    childSpan.addData({ stmt, exception: e });
                                    throw e;
                                } finally {
                                    childSpan.finish();
                                }
                            },
                        });
                    },
                });
            },
        },
    );
}
