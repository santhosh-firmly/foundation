let totalRequests = 0;

let instanceId;

export function incrementAndGetTotalRequests() {
    return ++totalRequests;
}

export function getTotalRequests() {
    return totalRequests;
}

export function setInstanceId(newInstanceId) {
    instanceId = newInstanceId;
}

export function getInstanceId() {
    if (!instanceId) {
        instanceId = [...Array(6)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    }
    return instanceId;
}
