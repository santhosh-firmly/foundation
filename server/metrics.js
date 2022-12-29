// import { wrapModule } from '@cloudflare/workers-honeycomb-logger';

export default function wrapRequest(serviceName, version, entryPoint) {
    return entryPoint;
    // // TODO: Generalize how the metrics will be collected and reported among platforms.
    // // For now, using cloudflare + honeycomb or pure cloudflare.
    // const config = {
    //     data: {
    //         version,
    //     },
    //     redactRequestHeaders: ['authorization', 'cookie', 'x-firmly-authorization'],
    //     serviceName,
    // };

    // return wrapModule(config, entryPoint);
}
