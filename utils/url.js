export function getDomain(url) {
    const hostnameRegExp = /^(?:https?:\/\/)?(?:[^@/\n]+@)?(?:www\.)?([^:/\n]+)/;
    return hostnameRegExp.exec(url)?.[1];
}

export function getCookieDomain(url = '') {
    // Slight change over getDomain(url)
    // Here, we also transform '.domain.com' to 'domain.com'. So we can simplify how we store in cookie jar
    const hostnameRegExp = /^(?:https?:\/\/)?(?:[^@/\n]+@)?(?:www)?(?:\.)?([^:/\n]+)/;
    return hostnameRegExp.exec(url)?.[1];
}

export function getAllSubdomains(domain) {
    const parts = domain.split('.');
    return parts.map((_, index) => parts.slice(index).join('.'));
}

export function getSLDomain(hostname = '') {
    return hostname.split('.').splice(-2).join('.');
}
