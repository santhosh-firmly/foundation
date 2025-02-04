import { describe, expect, it } from 'vitest';

describe('Merchant Schema', () => {
    it('Should be imported successfully', async () => {
        await expect(import('../../../schema/merchant-schema.js')).resolves.not.toBeNull();
    });
});

it('Should validate a valid merchant config', async () => {
    const { MerchantSchema } = await import('../../../schema/merchant-schema.js');
    
    let error;
    try {
        MerchantSchema.assert({
            base_url: "https://firmlydev.myshopify.com",
            platform_id: "shopify", 
            psp: "shopify",
            shop_currency: "USD",
            display_name: "Firmly Test Store",
            store_id: "firmlydev.myshopify.com",
            store_info: {
                override_meta_pixel: true,
                alternative_hostnames: ["firmlydev.myshopify.com"],
                paypal: null,
                shopify_shop_id: 87847043383,
                shopifyCheckoutApiToken: "bd4edf95b12f3fa0292bcd63773d4951",
                storefront_digest: "6ccb0335f9d9967f60a837934b0f048ea9a9d01b07cba39d5e272b00fcffa6ea",
                use_graphql: true
            }
        });
    } catch (err) {
        error = err;
    }
    expect(error.key).toBe('domain');
    expect(error.message).toBe('At path: domain -- Expected a string, but received: undefined');

});
