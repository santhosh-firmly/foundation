let totalRequests = 0;

export function incrementAndGetTotalRequests() {
    return ++totalRequests;
}

export function getTotalRequests() {
    return totalRequests;
}
