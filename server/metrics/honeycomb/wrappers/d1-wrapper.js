export function WrapD1(tracer, D1Name, D1) {
    return new Proxy(
        /* Proxy Target */ D1,
        /* Proxy Handler */ {
            // because we are only using D1.prepare in foundation/data-management/strategies/d1.js
            // I am assuming that this is the only way we are accessing the D1 database
            get: (target, prop, reciever) => {
                const method = Reflect.get(target, prop, reciever);
                //Method is a functionObject
                //TODO add support for DB.EXEC,DUMP,and BATCH
                
                if (prop=="prepare") {
                    return new Proxy(method, {
                        apply: (target2, thisArg, argumentsList) => {
                            //TODO check if I need a try catch here!
                            const preparedStatement = Reflect.apply(target2, thisArg, argumentsList);
                            //preparedStatement is a D1PreparedStatement obj
                            return wrapD1PreparedStatement(tracer,D1Name,preparedStatement,argumentsList)
                        }
                    })
                } else {
                    //this means that the method was not defined
                    return method;
                }
            }
        }
    );
}
function wrapD1PreparedStatement(tracer, D1Name, D1PreparedStatement,stmt){
    if(D1PreparedStatement){
        return new Proxy(
            D1PreparedStatement,
            {
                get: (target, prop, reciever) => {
                    const method = Reflect.get(target, prop, reciever);
                    //all and prop both return meta ans success as parts of the response package so we can use the same code for both.
                    if(prop=="all"||prop=="run"){
                        return new Proxy(method,
                            {
                                apply: async (target2, thisArg, argumentsList) => {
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
                                    //this is temporary until i figure out how to do the SQLBind Method
                                    tracer.startChildSpan(D1Name,"D1 Binding").log(argumentsList).finish()
                                    const boundD1stmt=Reflect.apply(target2,thisArg,argumentsList)
                                    return wrapD1PreparedStatement(tracer,D1Name,boundD1stmt,stmt)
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
    return null
}
//NOT WORKING 
//TODO FIX!
function SQLBind(stmt,...bindings){
    let i=1
    stmt=stmt+""
    if(!Array.isArray(bindings)){
        bindings=[bindings]
    }
    if(bindings){
        bindings.forEach(element => {
            stmt.replace("?"+i,element)
        });
    }else{
        throw Error("No bindings " +bindings+"   "+stmt)
    }
    return stmt
}   


