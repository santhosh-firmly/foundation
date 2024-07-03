import {contextStore} from '../server/router' 
export default async function sleep(ms) {
    return new Promise((resolve) => {
        let tracer=contextStore.getStore()?.tracer
        console.log(tracer?.constructor?.name)
        let childSpan=tracer.startChildSpan(`sleep`,`sleep ${ms} ms`)
        //set timeout is async
        setTimeout(()=>{
            console.log(JSON.stringify(childSpan.eventMeta))
            childSpan.finish();
            resolve()
        }, ms);
    });
}
