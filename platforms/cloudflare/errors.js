const contentType = {
    'content-type': 'application/json;charset=UTF-8',
};

export function methodNotAllowed() {
    return new Response(
        JSON.stringify({
            code: 405,
            error: 'MethodNotAllowed',
            description: 'This method is not allowed for this resource.',
        }),
        {
            status: 405,
            headers: contentType,
        },
    );
}

export function notFound() {
    return new Response(
        JSON.stringify({
            code: 404,
            error: 'NotFound',
            description: 'This route was not found in this server.',
        }),
        {
            status: 404,
            headers: contentType,
        },
    );
}

export function unexpected() {
    return new Response(
        JSON.stringify({
            code: 500,
            error: 'InternalServerError',
            description: 'Internal server error.',
        }),
        {
            status: 500,
            headers: contentType,
        },
    );
}
