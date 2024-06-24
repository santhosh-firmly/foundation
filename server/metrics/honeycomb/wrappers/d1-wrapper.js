
export function WrapD1(tracer, D1Name, D1) {
    return new Proxy(
        /* Proxy Target */ D1,
        /* Proxy Handler */ {
            // because we are only using D1.prepare in foundation/data-management/strategies/d1.js
            // I am assuming that this is the only way we are accessing the D1 databases
            // TODO : doubleCheck this
            // TODO : Do I log the started asking for request here or let it be handeled with the logger as it is currently?
            get: (target, prop, reciever) => {
                const method = Reflect.get(target, prop, reciever);
                //Method is a functionObject
                //TODO add support for DB.EXEC,DUMP,and BATCH
                
                if (prop=="prepare") {
                    return new Proxy(method, {
                        apply: (target2, thisArg, argumentsList) => {
                            const preparedStatement = Reflect.apply(target2, thisArg, argumentsList);
                            //preparedStatement is a D1PreparedStatement obj
                            return wrapD1PreparedStatement(tracer,D1Name,preparedStatement)
                        }
                    })
                } else {
                    //this means that the method was not defined
                    return method;
                }
                return new Proxy(unboundstmt, {
                    bind: (...bindings) => {
                        throw Error("am here")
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
            prepare: (query)=>{
                const unboundstmt = Reflect.prepare(query);
                if(unboundstmt)
                    throw new Error(typeof(unboundstmt)+"  "+JSON.stringify(query))
                return unboundstmt
            }
            
        }
    );
}
function wrapD1PreparedStatement(tracer, D1Name, D1PreparedStatement){
    if(D1PreparedStatement){
        return new Proxy(
            D1PreparedStatement,
            {
                get: (target, prop, reciever) => {
                    const method = Reflect.get(target, prop, reciever);
                    if(prop=="all"){
                        return new Proxy(method,
                            {
                                apply: async (target2, thisArg, argumentsList) => {
                                    const stmt=thisArg.toString()
                                    const childSpan = tracer.startChildSpan(D1Name, `D1 ${stmt}`);
                                    try{
                                        const response=await Reflect.apply(target2,thisArg,argumentsList)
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
                                }
                            }
                        )
                    }else if(prop=="bind"){
                        return new Proxy(method,
                            {
                                apply: (target2, thisArg, argumentsList) => {
                                    const boundD1stmt=Reflect.apply(target2,thisArg,argumentsList)
                                    return wrapD1PreparedStatement(tracer,D1Name,boundD1stmt)
                                }
                            }
                        )
                    }else{
                        //not a valid method for D1PreparedStatement
                        return method
                    }
                }
            }
        )
    }
    throw Error("am here")
    return null
}
