export function deleteAllExcept(obj, fieldsToKeep) {
    for (const key in obj) {
        if (Object.hasOwn(obj, key) && !fieldsToKeep.includes(key)) {
            // eslint-disable-next-line no-param-reassign
            delete obj[key];
        }
    }
}
