export function getCookieValue(context, cookieName) {
    const cookie = context.request?.headers?.get?.('cookie');
    const cookieValue = cookie?.match?.(new RegExp(`${cookieName}=([^;]+)`))?.[1];
    if (cookieValue) {
        return decodeURIComponent(cookieValue);
    }

    return null;
}

export function extractCookieValue(cookie) {
    return cookie?.split(/=([^;]+);?/s)?.[1];
}
