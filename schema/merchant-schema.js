import { array, boolean, number, object, optional, string } from './definitions.js';
import { uri } from './common.js';

export const MerchantSchema = object({
    // Required: Core merchant identification
    domain: string(),
    platform_id: string(),
    base_url: uri(),
    psp: string(),
    cookie_url: uri(),
    allowed_countries: array(string()),

    // Merchant presentation details
    presentation: object({
        name: string(),
        slogan: optional(string()),
        colors: optional(object({
            primary: string(),
            action: string(),
            secondary: optional(string()),
            background: optional(string()),
        })),
        terms_of_service_url: optional(uri()),
        privacy_policy_url: optional(uri()),
        logo_url: optional(uri()),
        icon_url: optional(uri()),
        support_email: optional(string()),
        support_phone: optional(string()),
    }),

    // DOM selectors for key actions
    css_selectors: optional(object({
        checkout_action: string(),
        buy_now_action: string(),
        add_to_cart: optional(string()),
        cart_icon: optional(string()),
        price_element: optional(string()),
    })),

    // Page configurations
    pages: optional(object({
        pdp: object({
            path: string(),
            pattern: string(), // RegExp not directly supported, using string
            slug_pattern: string(),
            required_params: optional(array(string())),
        }),
        checkout: object({
            path: string(),
            pattern: string(), // RegExp not directly supported, using string
            allowed_params: optional(array(string())),
        }),
        search: object({
            path: string(),
            pattern: string(), // RegExp not directly supported, using string
            query_param: optional(string()),
        }),
        robots: object({
            pattern: string(), // RegExp not directly supported, using string
            path: optional(string()),
        }),
        sitemap: object({
            pattern: string(), // RegExp not directly supported, using string
            path: optional(string()),
        }),
        cart: optional(object({
            path: string(),
            pattern: string(), // RegExp not directly supported, using string
        })),
    })),

    // Monitoring configuration
    monitoring: optional(object({
        enabled: boolean(),
        interval: string(),
        type: string(),
        tests: array(object({
            id: string(),
            name: string(),
            url: uri(),
            timeout: optional(number()),
            expected_status: optional(number()),
            headers: optional(object()),
        })),
        alerts: optional(object({
            email: array(string()),
            slack: uri(),
            threshold: number(),
        })),
    })),

    // Optional additional configurations
    features: optional(object({
        enable_analytics: boolean(),
        enable_cart: boolean(),
        enable_wishlist: boolean(),
    })),
    
    api: optional(object({
        endpoints: object({
            cart: uri(),
            inventory: uri(),
            search: uri(),
        }),
        headers: object(),
        timeout: number(),
    })),
});