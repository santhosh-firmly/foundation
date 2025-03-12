# Declarative HTML Extractor

A powerful and flexible HTML extraction library that allows you to extract and transform HTML content using a declarative configuration syntax.

> **Note**: This library is built specifically for Cloudflare Workers and uses Cloudflare's [HTMLRewriter](https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/) under the hood. It provides a declarative layer on top of HTMLRewriter to simplify complex data extraction from HTML.

## Features

- 🔍 Extract text content, attributes, and nested structures
- 📝 Transform extracted data with built-in and custom formatters
- 📦 Support for complex data structures (objects, lists, tables)
- 🌳 Handle deeply nested XML/HTML elements
- 🔄 Chain multiple formatters
- 🔄 Custom extraction handlers
- 🎨 Extend with custom formatters

## Requirements

This library requires a Cloudflare Workers environment as it depends on Cloudflare's [HTMLRewriter API](https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/). It cannot be used in other environments like Node.js or the browser.
 
## Basic Usage

Sample HTML:
```html
<div class="title">Hello World</div>
```

Configuration:
```javascript
import { createHTMLExtractor } from 'foundation/clients/html-extractor.js';

const config = {
    extractions: [
        {
            selector: '.title',
            type: 'text',
            params: {
                variable: 'title',
                format: 'capitalize',
            },
        },
    ],
};

const results = [];
const extractor = await createHTMLExtractor(config, (result) => results.push(result));
await extractor.process(new Response(html));

// Results: [{ title: 'Hello world' }]
```

## Extraction Types

### Text Extraction

Sample HTML:
```html
<div class="description">
    This is a product description   
</div>
```

Configuration:
```javascript
{
    selector: '.description',
    type: 'text',
    params: {
        variable: 'description',
        format: 'trim'
    }
}

// Result: { description: 'This is a product description' }
```

### Attribute Extraction

Sample HTML:
```html
<img class="product-image" src="https://example.com/image.jpg" alt="Product Image">
```

Configuration:
```javascript
{
    selector: 'img',
    type: 'attribute',
    params: {
        attribute: 'src',
        variable: 'imageUrl'
    }
}

// Result: { imageUrl: 'https://example.com/image.jpg' }
```

### Object Extraction

Sample HTML:
```html
<div class="product">
    <h2 class="name">Wireless Headphones</h2>
    <span class="price">$99.99</span>
    <div class="stock">In Stock</div>
</div>
```

Configuration:
```javascript
{
    selector: '.product',
    type: 'object',
    params: {
        variable: 'product',
        properties: [
            {
                selector: '.name',
                type: 'text',
                variable: 'name'
            },
            {
                selector: '.price',
                type: 'text',
                variable: 'price'
            },
            {
                selector: '.stock',
                type: 'text',
                variable: 'stockStatus'
            }
        ]
    }
}

// Result: {
//     product: {
//         name: 'Wireless Headphones',
//         price: '$99.99',
//         stockStatus: 'In Stock'
//     }
// }
```

### List Extraction

Sample HTML:
```html
<ul class="items">
    <li class="item">
        <span class="name">Item 1</span>
        <span class="price">$10.00</span>
    </li>
    <li class="item">
        <span class="name">Item 2</span>
        <span class="price">$20.00</span>
    </li>
    <li class="item">
        <span class="name">Item 3</span>
        <span class="price">$30.00</span>
    </li>
</ul>
```

Configuration:
```javascript
{
    selector: '.items',
    type: 'list',
    params: {
        variable: 'items',
        itemSelector: '.item',
        item: {
            type: 'object',
            params: {
                properties: [
                    {
                        selector: '.name',
                        type: 'text',
                        variable: 'name'
                    },
                    {
                        selector: '.price',
                        type: 'text',
                        variable: 'price'
                    }
                ]
            }
        }
    }
}

// Result: {
//     items: [
//         { name: 'Item 1', price: '$10.00' },
//         { name: 'Item 2', price: '$20.00' },
//         { name: 'Item 3', price: '$30.00' }
//     ]
// }
```

### Table Extraction

Sample HTML:
```html
<table class="data-table">
    <tr>
        <th>Name</th>
        <th>Age</th>
        <th>City</th>
    </tr>
    <tr>
        <td>John Doe</td>
        <td>30</td>
        <td>New York</td>
    </tr>
    <tr>
        <td>Jane Smith</td>
        <td>25</td>
        <td>London</td>
    </tr>
</table>
```

Configuration:
```javascript
{
    selector: '.data-table',
    type: 'table',
    params: {
        variable: 'table',
        headers: [
            {
                selector: 'th',
                type: 'text'
            }
        ],
        rowSelector: 'tr',
        columns: [
            {
                selector: 'td:nth-child(1)',
                type: 'text',
                params: {
                    variable: 'name'
                }
            },
            {
                selector: 'td:nth-child(2)',
                type: 'text',
                params: {
                    variable: 'age'
                }
            },
            {
                selector: 'td:nth-child(3)',
                type: 'text',
                params: {
                    variable: 'city'
                }
            }
        ]
    }
}

// Result: {
//     table: {
//         headers: ['Name', 'Age', 'City'],
//         rows: [
//             { name: 'John Doe', age: '30', city: 'New York' },
//             { name: 'Jane Smith', age: '25', city: 'London' }
//         ]
//     }
// }
```

## Optional Properties

You can mark certain properties as optional in object extractions. When a property is marked as optional and the element is not found in the HTML, the property will be set to `null` instead of causing an error.

Sample HTML:
```html
<div class="product">
    <span class="name">T-Shirt</span>
    <span class="price">$29.99</span>
    <!-- No discount element present -->
</div>
```

Configuration:
```javascript
{
    selector: '.product',
    type: 'object',
    params: {
        variable: 'product',
        properties: [
            {
                selector: '.name',
                type: 'text',
                variable: 'name'
            },
            {
                selector: '.price',
                type: 'text',
                variable: 'price'
            },
            {
                selector: '.discount',
                type: 'text',
                params: {
                    variable: 'discount',
                    optional: true  // Mark as optional
                }
            }
        ]
    }
}

// Result: {
//     product: {
//         name: 'T-Shirt',
//         price: '$29.99',
//         discount: null  // Optional property is null when not found
//     }
// }
```

## Complex E-commerce Example

Here's a comprehensive example showing how to extract complex e-commerce cart data including nested objects, optional properties, and custom formatters:

Sample HTML:
```html
<div class="shopping-cart">
    <!-- Cart Summary -->
    <div class="cart-summary">
        <div class="subtotal">
            <span class="amount">199.97</span>
        </div>
        <div class="shipping">
            <span class="amount">12.99</span>
            <div class="method">Express Delivery (2-3 days)</div>
        </div>
        <div class="tax">
            <span class="amount">21.50</span>
            <span class="rate">(10%)</span>
        </div>
        <div class="total">
            <span class="amount">234.46</span>
            <span class="currency">USD</span>
        </div>
    </div>

    <!-- Cart Items -->
    <ul class="cart-items">
        <li class="cart-item" data-product-id="PRD123">
            <h3 class="product-name">Premium Wireless Headphones</h3>
            <span class="sku">SKU-WH-123</span>
            <span class="category">Electronics</span>
            <div class="product-variant">
                <span class="color" data-color-code="#000000">Black</span>
                <span class="size">One Size</span>
            </div>
            <div class="pricing">
                <span class="original-price">149.99</span>
                <span class="discount">-20%</span>
                <span class="final-price">119.99</span>
            </div>
            <div class="quantity">
                <input type="number" class="qty-input" value="1">
                <span class="stock-status" data-in-stock="true">In Stock</span>
            </div>
        </li>
    </ul>

    <!-- Promotions -->
    <div class="promotions">
        <div class="promo-item" data-code="SUMMER20">
            <span class="description">Summer Sale 20% Off</span>
            <span class="savings">-30.00</span>
        </div>
    </div>
</div>
```

Configuration:
```javascript
const customFormatters = {
    formatPrice: (value) => `$${parseFloat(value).toFixed(2)}`,
    formatDiscount: (value) => {
        if (!value) return null;
        const discount = parseFloat(value);
        return discount ? `${Math.abs(discount)}% off` : null;
    },
    formatSavings: (value) => `-$${Math.abs(parseFloat(value)).toFixed(2)}`
};

const config = {
    extractions: [
        // Cart Summary
        {
            selector: '.cart-summary',
            type: 'object',
            params: {
                variable: 'summary',
                properties: [
                    {
                        selector: '.subtotal .amount',
                        type: 'text',
                        params: {
                            variable: 'subtotal',
                            format: {
                                type: 'custom',
                                name: 'formatPrice'
                            }
                        }
                    },
                    {
                        selector: '.shipping',
                        type: 'object',
                        params: {
                            variable: 'shipping',
                            properties: [
                                {
                                    selector: '.amount',
                                    type: 'text',
                                    params: {
                                        variable: 'cost',
                                        format: {
                                            type: 'custom',
                                            name: 'formatPrice'
                                        }
                                    }
                                },
                                {
                                    selector: '.method',
                                    type: 'text',
                                    params: {
                                        variable: 'method',
                                        format: 'trim'
                                    }
                                }
                            ]
                        }
                    }
                ]
            }
        },

        // Cart Items
        {
            selector: '.cart-items',
            type: 'list',
            params: {
                variable: 'items',
                itemSelector: '.cart-item',
                item: {
                    type: 'object',
                    params: {
                        properties: [
                            {
                                selector: '',
                                type: 'attribute',
                                params: {
                                    attribute: 'data-product-id',
                                    variable: 'id'
                                }
                            },
                            {
                                selector: '.product-name',
                                type: 'text',
                                params: {
                                    variable: 'name',
                                    format: 'trim'
                                }
                            },
                            {
                                selector: '.pricing',
                                type: 'object',
                                params: {
                                    variable: 'pricing',
                                    properties: [
                                        {
                                            selector: '.original-price',
                                            type: 'text',
                                            params: {
                                                variable: 'original',
                                                format: {
                                                    type: 'custom',
                                                    name: 'formatPrice'
                                                }
                                            }
                                        },
                                        {
                                            selector: '.discount',
                                            type: 'text',
                                            params: {
                                                variable: 'discount',
                                                format: {
                                                    type: 'custom',
                                                    name: 'formatDiscount'
                                                },
                                                optional: true
                                            }
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                }
            }
        }
    ]
};

// Result:
// {
//     summary: {
//         subtotal: '$199.97',
//         shipping: {
//             cost: '$12.99',
//             method: 'Express Delivery (2-3 days)'
//         }
//     },
//     items: [
//         {
//             id: 'PRD123',
//             name: 'Premium Wireless Headphones',
//             pricing: {
//                 original: '$149.99',
//                 discount: '20% off'
//             }
//         }
//     ]
// }
```

This example demonstrates:
- Nested object extraction (cart summary, shipping details)
- List extraction with complex items (cart items)
- Optional properties with custom formatting (discount)
- Custom formatters for price and discount values
- Attribute extraction from elements
- Combining multiple extraction types


### Nested List Extraction

The extractor supports deeply nested list structures, allowing you to extract hierarchical data where lists contain objects that themselves contain nested lists.

Sample HTML:
```html
<div class="departments">
    <div class="department">
        <h2>Electronics</h2>
        <ul class="items">
            <li class="item">
                <span class="name">Smartphone</span>
                <ul class="specs">
                    <li class="spec">
                        <span class="label">Screen</span>
                        <span class="value">6.1 inch</span>
                    </li>
                    <li class="spec">
                        <span class="label">Battery</span>
                        <span class="value">4000mAh</span>
                    </li>
                </ul>
            </li>
        </ul>
    </div>
</div>
```

Configuration:
```javascript
{
    selector: '.departments',
    type: 'list',
    params: {
        variable: 'departments',
        itemSelector: '.department',
        item: {
            type: 'object',
            params: {
                properties: [
                    {
                        selector: 'h2',
                        type: 'text',
                        params: {
                            variable: 'name'
                        }
                    },
                    {
                        selector: '.items',
                        type: 'list',  // First level of nesting
                        params: {
                            variable: 'items',
                            itemSelector: '.item',
                            item: {
                                type: 'object',
                                params: {
                                    properties: [
                                        {
                                            selector: '.name',
                                            type: 'text',
                                            params: {
                                                variable: 'name'
                                            }
                                        },
                                        {
                                            selector: '.specs',
                                            type: 'list',  // Second level of nesting
                                            params: {
                                                variable: 'specifications',
                                                itemSelector: '.spec',
                                                item: {
                                                    type: 'object',
                                                    params: {
                                                        properties: [
                                                            {
                                                                selector: '.label',
                                                                type: 'text',
                                                                params: {
                                                                    variable: 'label'
                                                                }
                                                            },
                                                            {
                                                                selector: '.value',
                                                                type: 'text',
                                                                params: {
                                                                    variable: 'value'
                                                                }
                                                            }
                                                        ]
                                                    }
                                                }
                                            }
                                        }
                                    ]
                                }
                            }
                        }
                    }
                ]
            }
        }
    }
}
```

This configuration will produce:
```javascript
{
    departments: [
        {
            name: 'Electronics',
            items: [
                {
                    name: 'Smartphone',
                    specifications: [
                        { label: 'Screen', value: '6.1 inch' },
                        { label: 'Battery', value: '4000mAh' }
                    ]
                }
            ]
        }
    ]
}
```

Key features of nested list extraction:
- Lists can be nested to any depth within objects or other lists
- Each level can use different extraction types (text, attributes, objects, lists)
- Each level can have its own CSS selectors and variable names
- Properties from different levels are correctly aggregated into the final structure


## Built-in Formatters

- `trim`: Remove leading and trailing whitespace
- `capitalize`: Capitalize the first letter, lowercase the rest
- `uppercase`: Convert text to uppercase
- `date`: Convert text to ISO date string

## Formatters

### Chaining Formatters

Sample HTML:
```html
<div class="text">   hello WORLD   </div>
```

Configuration:
```javascript
{
    selector: '.text',
    type: 'text',
    params: {
        variable: 'text',
        format: ['trim', 'capitalize']
    }
}

// Result: { text: 'Hello world' }
```

### Custom Formatters

Sample HTML:
```html
<div class="price">1234.5678</div>
<div class="text">hello world</div>
```

Configuration:
```javascript
const customFormatters = {
    formatPrice: (value) => `$${parseFloat(value).toFixed(2)}`,
    addExclamation: (value, options = {}) => `${value}${'!'.repeat(options.count || 1)}`
};

const config = {
    extractions: [
        {
            selector: '.price',
            type: 'text',
            params: {
                variable: 'price',
                format: {
                    type: 'custom',
                    name: 'formatPrice'
                }
            }
        },
        {
            selector: '.text',
            type: 'text',
            params: {
                variable: 'text',
                format: [
                    'capitalize',
                    {
                        type: 'custom',
                        name: 'addExclamation',
                        options: { count: 3 }
                    }
                ]
            }
        }
    ]
};

// Result: {
//     price: '$1234.57',
//     text: 'Hello world!!!'
// }
```

## XML Support

Sample XML:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<order>
    <customer>
        <name>John Doe</name>
        <contact>
            <email>john@example.com</email>
            <phone>123-456-7890</phone>
            <address>
                <street>123 Main St</street>
                <city>Anytown</city>
                <country>USA</country>
            </address>
        </contact>
    </customer>
</order>
```

Configuration:
```javascript
const config = {
    extractions: [
        {
            selector: 'customer',
            type: 'object',
            params: {
                variable: 'customer',
                properties: [
                    {
                        selector: 'name',
                        type: 'text',
                        params: {
                            variable: 'name'
                        }
                    },
                    {
                        selector: 'contact',
                        type: 'object',
                        params: {
                            variable: 'contact',
                            properties: [
                                {
                                    selector: 'email',
                                    type: 'text',
                                    params: {
                                        variable: 'email'
                                    }
                                },
                                {
                                    selector: 'phone',
                                    type: 'text',
                                    params: {
                                        variable: 'phone'
                                    }
                                },
                                {
                                    selector: 'address',
                                    type: 'object',
                                    params: {
                                        variable: 'address',
                                        properties: [
                                            {
                                                selector: 'street',
                                                type: 'text',
                                                params: {
                                                    variable: 'street'
                                                }
                                            },
                                            {
                                                selector: 'city',
                                                type: 'text',
                                                params: {
                                                    variable: 'city'
                                                }
                                            },
                                            {
                                                selector: 'country',
                                                type: 'text',
                                                params: {
                                                    variable: 'country'
                                                }
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    }
                ]
            }
        }
    ]
};

// Result: {
//     customer: {
//         name: 'John Doe',
//         contact: {
//             email: 'john@example.com',
//             phone: '123-456-7890',
//             address: {
//                 street: '123 Main St',
//                 city: 'Anytown',
//                 country: 'USA'
//             }
//         }
//     }
// }
```

## Custom Extraction Handler

For complex transformations or when you need direct access to the raw HTMLRewriter element, you can use the custom extraction type. This allows you to provide your own handler function to process elements.

Sample HTML:
```html
<div class="product-grid">
    <article class="product" 
        data-id="123" 
        data-name="Gaming Mouse" 
        data-price="79.99"
        data-stock="5"
        data-category="Gaming"
        data-tags="gaming,mouse,rgb">
        <div class="status" data-in-stock="true">In Stock</div>
    </article>
    <article class="product" 
        data-id="456" 
        data-name="Mechanical Keyboard" 
        data-price="159.99"
        data-stock="0"
        data-category="Gaming"
        data-tags="gaming,keyboard,mechanical">
        <div class="status" data-in-stock="false">Out of Stock</div>
    </article>
</div>
```

Configuration:
```javascript
let products = [];
const config = {
    extractions: [
        {
            selector: '.product',
            type: 'custom',
            params: {
                variable: 'products',
                _ref: products,  // Reference to maintain state across elements
                handler: (element) => {
                    // Extract and process all data attributes
                    const id = element.getAttribute('data-id');
                    const name = element.getAttribute('data-name');
                    const price = parseFloat(element.getAttribute('data-price'));
                    const stock = parseInt(element.getAttribute('data-stock'));
                    const category = element.getAttribute('data-category');
                    const tags = element.getAttribute('data-tags')?.split(',') || [];

                    // Complex processing
                    products.push({
                        id,
                        name,
                        price: `$${price.toFixed(2)}`,
                        category,
                        tags,
                        inventory: {
                            quantity: stock,
                            status: stock > 0 ? 'in_stock' : 'out_of_stock',
                            level: stock > 10 ? 'high' : stock > 5 ? 'medium' : 'low'
                        }
                    });
                    return products;
                }
            }
        }
    ]
};

// Result:
// {
//     products: [
//         {
//             id: '123',
//             name: 'Gaming Mouse',
//             price: '$79.99',
//             category: 'Gaming',
//             tags: ['gaming', 'mouse', 'rgb'],
//             inventory: {
//                 quantity: 5,
//                 status: 'in_stock',
//                 level: 'low'
//             }
//         },
//         {
//             id: '456',
//             name: 'Mechanical Keyboard',
//             price: '$159.99',
//             category: 'Gaming',
//             tags: ['gaming', 'keyboard', 'mechanical'],
//             inventory: {
//                 quantity: 0,
//                 status: 'out_of_stock',
//                 level: 'low'
//             }
//         }
//     ]
// }
```

The custom extraction handler provides:
- Direct access to HTMLRewriter element methods
- Ability to perform complex transformations
- State management across multiple elements using `_ref`
- Full control over the extraction and transformation process

The `_ref` parameter allows you to maintain state across multiple elements that match your selector. This is particularly useful when you need to:
- Build an array of items
- Aggregate data from multiple elements
- Track relationships between elements
- Perform calculations across elements

## HTTP Integration

The HTML Extractor provides several functions to fetch and extract data from URLs.

### extractFromGet

Simplified function to fetch and extract data using GET requests:

```javascript
import { extractFromGet } from 'foundation/clients/html-extractor.js';

const extractorConfig = {
    extractions: [
        {
            selector: '.product-title',
            type: 'text',
            params: {
                variable: 'title'
            }
        }
    ]
};

// Simple usage with just URL and extractor config
const result = await extractFromGet(context, 'https://example.com/product/123', {
    extractorConfig: extractorConfig
});

// Advanced usage with request options
const result = await extractFromGet(context, 'https://example.com/product/123', {
    extractorConfig: extractorConfig,
    requestConfig: {
        headers: {
            'Accept': 'text/html',
            'User-Agent': 'Custom/1.0'
        },
        proxyThrough: 'US',
        noCookieJar: true
    }
});
```

### extractFromPost

Simplified function to fetch and extract data using POST requests:

```javascript
import { extractFromPost } from 'foundation/clients/html-extractor.js';

const extractorConfig = {
    extractions: [
        {
            selector: '.search-results .product',
            type: 'list',
            params: {
                variable: 'products',
                itemSelector: '.product'
            }
        }
    ]
};

// With JSON payload
const result = await extractFromPost(context, 'https://example.com/search', {
    extractorConfig: extractorConfig,
    requestConfig: {
        json: {
            category: 'electronics',
            page: 1
        }
    }
});

// With form data and request options
const result = await extractFromPost(context, 'https://example.com/search', {
    extractorConfig: extractorConfig,
    requestConfig: {
        body: new URLSearchParams({
            query: 'headphones',
            sort: 'price_asc'
        }),
        headers: {
            'Accept': 'text/html',
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        proxyThrough: 'US'
    }
});
```

### Features

- Supports all HTTP methods (GET, POST, PUT, etc.)
- Full request configuration (headers, body, cookies)
- Proxy support
- Custom formatters
- Cookie jar integration
- User agent handling

### Error Handling

The function will throw an error if:
- The HTTP request fails
- The response is not HTML
- The extraction configuration is invalid

```javascript
try {
    const result = await extractFromURL(context, config, requestConfig);
} catch (error) {
    if (error.statusCode) {
        // HTTP error
        console.error(`HTTP ${error.statusCode}:`, error.message);
    } else {
        // Extraction error
        console.error('Extraction failed:', error);
    }
}
```
