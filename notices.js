export class FirmlyNotice {
    constructor(e) {
        Object.assign(this, e);
        Object.freeze(this);
    }

    extend(e) {
        return new FirmlyNotice({
            ...this,
            ...e,
        });
    }
}

export const CartWithoutTaxSync = /* @__PURE__ */ new FirmlyNotice({
    title: 'CartWithoutTaxSync',
    description: 'The tax is not synced for the current cart',
});
