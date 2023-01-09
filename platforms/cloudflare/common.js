let totalRequests = 0;
const instanceId = [...Array(6)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');

export function incrementAndGetTotalRequests() {
    return ++totalRequests;
}

export function getTotalRequests() {
    return totalRequests;
}

export function getInstanceId() {
    return instanceId;
}
