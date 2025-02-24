import { describe, test, expect } from 'vitest';

import { createHTMLExtractor, extractFromGet, extractFromPost } from '../../../clients/html-extractor.js';
import createContextMock, { createContextMockWithFetch } from '../mocks/context.js';
import { createFetchMock } from '../mocks/fetch.js';

describe('HTML Extractor', () => {
    test('extracts text content', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = '<div class="title">Hello World</div>';
        const config = {
            extractions: [
                {
                    selector: '.title',
                    type: 'text',
                    params: {
                        variable: 'title',
                        format: 'uppercase',
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([{ title: 'HELLO WORLD' }]);
    });
    test('extracts if element exists', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = '<div class="title">Hello World</div>';
        const config = {
            extractions: [
                {
                    selector: '.title',
                    type: 'exists',
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([{ exists: true }]);
    });

    test('extracts nested object properties', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="product">
                <h1 class="name">Product Name</h1>
                <span class="price">$99.99</span>
            </div>
        `;
        const config = {
            extractions: [
                {
                    selector: '.product',
                    type: 'object',
                    params: {
                        variable: 'product',
                        properties: [
                            {
                                selector: '.name',
                                type: 'text',
                                variable: 'name',
                            },
                            {
                                selector: '.price',
                                type: 'text',
                                variable: 'price',
                            },
                        ],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                product: {
                    name: 'Product Name',
                    price: '$99.99',
                },
            },
        ]);
    });

    test('extracts list items', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <ul class="items">
                <li class="item">Item 1</li>
                <li class="item">Item 2</li>
                <li class="item">Item 3</li>
            </ul>
        `;
        const config = {
            extractions: [
                {
                    selector: '.items',
                    type: 'list',
                    params: {
                        variable: 'items',
                        itemSelector: '.item',
                        item: {
                            type: 'text',
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                items: ['Item 1', 'Item 2', 'Item 3'],
            },
        ]);
    });

    test('extracts table data', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <table class="data-table">
                <tr>
                    <th>Name</th>
                    <th>Age</th>
                </tr>
                <tr>
                    <td>John</td>
                    <td>25</td>
                </tr>
                <tr>
                    <td>Jane</td>
                    <td>30</td>
                </tr>
            </table>
        `;
        const config = {
            extractions: [
                {
                    selector: '.data-table',
                    type: 'table',
                    params: {
                        variable: 'table',
                        headers: [
                            {
                                selector: 'th',
                                type: 'text',
                            },
                        ],
                        rowSelector: 'tr',
                        columns: [
                            {
                                selector: 'td:nth-child(1)',
                                type: 'text',
                                params: {
                                    variable: 'name',
                                },
                            },
                            {
                                selector: 'td:nth-child(2)',
                                type: 'text',
                                params: {
                                    variable: 'age',
                                },
                            },
                        ],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                table: {
                    headers: ['Name', 'Age'],
                    rows: [
                        { name: 'John', age: '25' },
                        { name: 'Jane', age: '30' },
                    ],
                },
            },
        ]);
    });

    test('extracts cart data', async () => {
        const context = createContextMock({ shopConfig: { shop_currency: 'USD' } }, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="cart">
                <div class="cart-mid BOIS_cart">
                    <ul class="checkOutOrderSummary">
                        <li>
                            <input type="hidden" class="gtm_product_code" value="1MAA190_4IND_30" />
                            <input type="hidden" class="gtm_product_name" value="LEGACY FEATHERWEIGHT JEANS" />
                            <input type="hidden" class="gtm_product_brand" value="TM" />
                            <input type="hidden" class="gtm_product_category" value="Pants" />
                            <input type="hidden" class="gtm_product_color" value="INDIGO" />
                            <input type="hidden" class="gtm_product_size" value="30" />
                            <input type="hidden" class="gtm_product_price" value="179.95" />
                            <input type="hidden" class="gtm_product_image" value="https://www.travismathew.com/wd/310th_sm_2GjWmIyWgpO12EJg.jpg" />
                            <input type="hidden" class="gtm_product_url" value="/tm/bottoms/pants/legacy-featherweight-jeans/p/1MAA190_4IND_30" />
                            <input type="hidden" class="gtm_product_original_price" value="179.95" />
                            <input type="hidden" class="gtm_product_gender" value="Men" />
                            <input type="hidden" class="ga4_item_category" value="bottoms" />
                            <input type="hidden" class="ga4_item_category2" value="pants" />
                            <div class="cart-product-details">
                                <div class="cart-order-item">
                                    <p class="p-color f-m">Quantity:<span class="f-bold">1</span></p>
                                    <h5 class="total">$179.95</h5>
                                </div>
                            </div>
                        </li>
                    </ul>
                </div>
                <input type="hidden" id="displayedAmount" value="194.94" />
            </div>
        `;

        const config = {
            extractions: [
                {
                    selector: '.checkOutOrderSummary li',
                    type: 'object',
                    params: {
                        variable: 'line_item',
                        properties: [
                            {
                                selector: 'input.gtm_product_code',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'sku',
                                },
                            },
                            {
                                selector: 'input.gtm_product_name',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'description',
                                },
                            },
                            {
                                selector: 'input.gtm_product_price',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'price',
                                    format: 'currency',
                                },
                            },
                            {
                                selector: 'input.gtm_product_image',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'image_url',
                                },
                            },
                            {
                                selector: '.f-bold',
                                type: 'text',
                                params: {
                                    variable: 'quantity',
                                },
                            },
                            {
                                selector: 'input.gtm_product_color',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'color',
                                },
                            },
                            {
                                selector: 'input.gtm_product_size',
                                type: 'attribute',
                                params: {
                                    attribute: 'value',
                                    variable: 'size',
                                },
                            },
                        ],
                    },
                },
                {
                    selector: '#displayedAmount',
                    type: 'attribute',
                    params: {
                        attribute: 'value',
                        variable: 'total',
                        format: 'currency',
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                line_item: {
                    sku: '1MAA190_4IND_30',
                    description: 'LEGACY FEATHERWEIGHT JEANS',
                    price: {
                        currency: 'USD',
                        value: 179.95,
                    },
                    image_url: 'https://www.travismathew.com/wd/310th_sm_2GjWmIyWgpO12EJg.jpg',
                    quantity: '1',
                    color: 'INDIGO',
                    size: '30',
                },
                total: {
                    currency: 'USD',
                    value: 194.94,
                },
            },
        ]);
    });

    test('extracts multiple line items from cart', async () => {
        const context = createContextMock({ shopConfig: { shop_currency: 'USD' } }, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="cart">
                <div class="cart-mid BOIS_cart">
                    <ul class="checkOutOrderSummary">
                        <li>
                            <input type="hidden" class="gtm_product_code" value="1MAA190_4IND_30" />
                            <input type="hidden" class="gtm_product_name" value="LEGACY FEATHERWEIGHT JEANS" />
                            <input type="hidden" class="gtm_product_color" value="INDIGO" />
                            <input type="hidden" class="gtm_product_size" value="30" />
                            <input type="hidden" class="gtm_product_price" value="179.95" />
                            <input type="hidden" class="gtm_product_image" value="https://www.travismathew.com/wd/310th_sm_2GjWmIyWgpO12EJg.jpg" />
                            <div class="cart-product-details">
                                <div class="cart-order-item">
                                    <p class="p-color f-m">Quantity:<span class="f-bold">1</span></p>
                                    <h5 class="total">$179.95</h5>
                                </div>
                            </div>
                        </li>
                        <li>
                            <input type="hidden" class="gtm_product_code" value="2ABC123_BLK_M" />
                            <input type="hidden" class="gtm_product_name" value="COTTON T-SHIRT" />
                            <input type="hidden" class="gtm_product_color" value="BLACK" />
                            <input type="hidden" class="gtm_product_size" value="M" />
                            <input type="hidden" class="gtm_product_price" value="29.95" />
                            <input type="hidden" class="gtm_product_image" value="https://www.travismathew.com/wd/tshirt.jpg" />
                            <div class="cart-product-details">
                                <div class="cart-order-item">
                                    <p class="p-color f-m">Quantity:<span class="f-bold">2</span></p>
                                    <h5 class="total">$59.90</h5>
                                </div>
                            </div>
                        </li>
                    </ul>
                </div>
                <input type="hidden" id="displayedAmount" value="239.85" />
            </div>
        `;

        const config = {
            extractions: [
                {
                    selector: '.checkOutOrderSummary',
                    type: 'list',
                    params: {
                        variable: 'line_items',
                        itemSelector: 'li',
                        item: {
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: 'input.gtm_product_code',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'sku',
                                        },
                                    },
                                    {
                                        selector: 'input.gtm_product_name',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'description',
                                        },
                                    },
                                    {
                                        selector: 'input.gtm_product_price',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'price',
                                            format: 'currency',
                                        },
                                    },
                                    {
                                        selector: 'input.gtm_product_image',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'image_url',
                                        },
                                    },
                                    {
                                        selector: '.f-bold',
                                        type: 'text',
                                        params: {
                                            variable: 'quantity',
                                        },
                                    },
                                    {
                                        selector: 'input.gtm_product_color',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'color',
                                        },
                                    },
                                    {
                                        selector: 'input.gtm_product_size',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'value',
                                            variable: 'size',
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
                {
                    selector: '#displayedAmount',
                    type: 'attribute',
                    params: {
                        attribute: 'value',
                        variable: 'total',
                        format: 'currency',
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                line_items: [
                    {
                        sku: '1MAA190_4IND_30',
                        description: 'LEGACY FEATHERWEIGHT JEANS',
                        price: {
                            currency: 'USD',
                            value: 179.95,
                        },
                        image_url: 'https://www.travismathew.com/wd/310th_sm_2GjWmIyWgpO12EJg.jpg',
                        quantity: '1',
                        color: 'INDIGO',
                        size: '30',
                    },
                    {
                        sku: '2ABC123_BLK_M',
                        description: 'COTTON T-SHIRT',
                        price: {
                            currency: 'USD',
                            value: 29.95,
                        },
                        image_url: 'https://www.travismathew.com/wd/tshirt.jpg',
                        quantity: '2',
                        color: 'BLACK',
                        size: 'M',
                    },
                ],
                total: {
                    currency: 'USD',
                    value: 239.85,
                },
            },
        ]);
    });

    test('extracts data from XML document', async () => {
        const context = createContextMock({ shopConfig: { shop_currency: 'USD' } }, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const xml = `
            <?xml version="1.0" encoding="UTF-8"?>
            <catalog>
                <book id="bk101">
                    <author>Gambardella, Matthew</author>
                    <title>XML Developer's Guide</title>
                    <genre>Computer</genre>
                    <price>44.95</price>
                    <publish_date>2000-10-01</publish_date>
                </book>
                <book id="bk102">
                    <author>Ralls, Kim</author>
                    <title>Midnight Rain</title>
                    <genre>Fantasy</genre>
                    <price>29.99</price>
                    <publish_date>2000-12-16</publish_date>
                </book>
            </catalog>
        `;

        const config = {
            extractions: [
                {
                    selector: 'catalog',
                    type: 'list',
                    params: {
                        variable: 'books',
                        itemSelector: 'book',
                        item: {
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: '',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'id',
                                            variable: 'id',
                                        },
                                    },
                                    {
                                        selector: 'author',
                                        type: 'text',
                                        params: {
                                            variable: 'author',
                                        },
                                    },
                                    {
                                        selector: 'title',
                                        type: 'text',
                                        params: {
                                            variable: 'title',
                                        },
                                    },
                                    {
                                        selector: 'genre',
                                        type: 'text',
                                        params: {
                                            variable: 'genre',
                                        },
                                    },
                                    {
                                        selector: 'price',
                                        type: 'text',
                                        params: {
                                            variable: 'price',
                                            format: 'currency',
                                        },
                                    },
                                    {
                                        selector: 'publish_date',
                                        type: 'text',
                                        params: {
                                            variable: 'publishDate',
                                            format: 'date',
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(xml));

        expect(results).toEqual([
            {
                books: [
                    {
                        id: 'bk101',
                        author: 'Gambardella, Matthew',
                        title: "XML Developer's Guide",
                        genre: 'Computer',
                        price: {
                            currency: 'USD',
                            value: 44.95,
                        },
                        publishDate: '2000-10-01T00:00:00.000Z',
                    },
                    {
                        id: 'bk102',
                        author: 'Ralls, Kim',
                        title: 'Midnight Rain',
                        genre: 'Fantasy',
                        price: {
                            currency: 'USD',
                            value: 29.99,
                        },
                        publishDate: '2000-12-16T00:00:00.000Z',
                    },
                ],
            },
        ]);
    });

    test('extracts nested XML elements', async () => {
        const context = createContextMock({ shopConfig: { shop_currency: 'USD' } }, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const xml = `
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
                <items>
                    <item sku="ABC123">
                        <name>Product 1</name>
                        <quantity>2</quantity>
                        <price>19.99</price>
                    </item>
                    <item sku="XYZ789">
                        <name>Product 2</name>
                        <quantity>1</quantity>
                        <price>29.99</price>
                    </item>
                </items>
            </order>
        `;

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
                                    variable: 'name',
                                },
                            },
                            {
                                selector: 'email',
                                type: 'text',
                                params: {
                                    variable: 'email',
                                },
                            },
                            {
                                selector: 'phone',
                                type: 'text',
                                params: {
                                    variable: 'phone',
                                },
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
                                                variable: 'street',
                                            },
                                        },
                                        {
                                            selector: 'city',
                                            type: 'text',
                                            params: {
                                                variable: 'city',
                                            },
                                        },
                                        {
                                            selector: 'country',
                                            type: 'text',
                                            params: {
                                                variable: 'country',
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
                {
                    selector: 'items',
                    type: 'list',
                    params: {
                        variable: 'items',
                        itemSelector: 'item',
                        item: {
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: '',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'sku',
                                            variable: 'sku',
                                        },
                                    },
                                    {
                                        selector: 'name',
                                        type: 'text',
                                        params: {
                                            variable: 'name',
                                        },
                                    },
                                    {
                                        selector: 'quantity',
                                        type: 'text',
                                        params: {
                                            variable: 'quantity',
                                        },
                                    },
                                    {
                                        selector: 'price',
                                        type: 'text',
                                        params: {
                                            variable: 'price',
                                            format: 'currency',
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(xml));

        expect(results).toEqual([
            {
                customer: {
                    name: 'John Doe',
                    email: 'john@example.com',
                    phone: '123-456-7890',
                    address: {
                        street: '123 Main St',
                        city: 'Anytown',
                        country: 'USA',
                    },
                },
                items: [
                    {
                        sku: 'ABC123',
                        name: 'Product 1',
                        quantity: '2',
                        price: {
                            currency: 'USD',
                            value: 19.99,
                        },
                    },
                    {
                        sku: 'XYZ789',
                        name: 'Product 2',
                        quantity: '1',
                        price: {
                            currency: 'USD',
                            value: 29.99,
                        },
                    },
                ],
            },
        ]);
    });

    test('supports chained format types', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="text">   hello WORLD   </div>
        `;
        const config = {
            extractions: [
                {
                    selector: '.text',
                    type: 'text',
                    params: {
                        variable: 'text',
                        format: ['trim', 'capitalize'],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([{ text: 'Hello world' }]);
    });

    test('supports custom formatters', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="price">$1234.5678</div>
            <div class="text">hello world</div>
        `;

        const customFormatters = {
            // Format price to exactly 2 decimal places and add dollar sign
            formatPrice: (value) => `$${parseFloat(value.replace(/[^0-9.-]+/g, '')).toFixed(2)}`,
            // Add exclamation marks based on count option
            addExclamation: (value, options = {}) => `${value}${'!'.repeat(options.count || 1)}`,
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
                            name: 'formatPrice',
                        },
                    },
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
                                options: { count: 3 },
                            },
                        ],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result), customFormatters);
        await extractor.process(new Response(html));

        expect(results).toEqual([{ price: '$1234.57', text: 'Hello world!!!' }]);
    });

    test('supports custom extraction handler', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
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
        `;
        let products = [];
        const config = {
            extractions: [
                {
                    selector: '.product',
                    type: 'custom',
                    params: {
                        variable: 'products',
                        _ref: products,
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
                                    level:
                                        stock > 10 ? 'high'
                                        : stock > 5 ? 'medium'
                                        : 'low',
                                },
                            });
                            return products;
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                products: [
                    {
                        id: '123',
                        name: 'Gaming Mouse',
                        price: '$79.99',
                        category: 'Gaming',
                        tags: ['gaming', 'mouse', 'rgb'],
                        inventory: {
                            quantity: 5,
                            status: 'in_stock',
                            level: 'low',
                        },
                    },
                    {
                        id: '456',
                        name: 'Mechanical Keyboard',
                        price: '$159.99',
                        category: 'Gaming',
                        tags: ['gaming', 'keyboard', 'mechanical'],
                        inventory: {
                            quantity: 0,
                            status: 'out_of_stock',
                            level: 'low',
                        },
                    },
                ],
            },
        ]);
    });

    test('custom extraction handler validates handler function', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = '<div class="test">Test</div>';
        const config = {
            extractions: [
                {
                    selector: '.test',
                    type: 'custom',
                    params: {
                        variable: 'test',
                        // Missing handler function
                    },
                },
            ],
        };

        await expect(async () => {
            const extractor = await createHTMLExtractor(context, config, () => {});
            await extractor.process(new Response(html));
        }).rejects.toThrow('Custom extraction type requires a handler function in params');
    });

    test('extracts complex e-commerce cart data', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="shopping-cart">
                <!-- Cart Summary -->
                <div class="cart-summary">
                    <div class="subtotal">
                        <span class="label">Subtotal:</span>
                        <span class="amount">199.97</span>
                    </div>
                    <div class="shipping">
                        <span class="label">Shipping:</span>
                        <span class="amount">12.99</span>
                        <div class="method">Express Delivery (2-3 days)</div>
                    </div>
                    <div class="tax">
                        <span class="label">Tax:</span>
                        <span class="amount">21.50</span>
                        <span class="rate">(10%)</span>
                    </div>
                    <div class="total">
                        <span class="label">Total:</span>
                        <span class="amount">234.46</span>
                        <span class="currency">USD</span>
                    </div>
                </div>

                <!-- Cart Items -->
                <ul class="cart-items">
                    <li class="cart-item" data-product-id="PRD123">
                        <div class="product-info">
                            <h3 class="product-name">Premium Wireless Headphones</h3>
                            <div class="product-meta">
                                <span class="sku">SKU-WH-123</span>
                                <span class="category">Electronics</span>
                            </div>
                            <div class="product-variant">
                                <span class="color" data-color-code="#000000">Black</span>
                                <span class="size">One Size</span>
                            </div>
                        </div>
                        <div class="pricing">
                            <span class="original-price">149.99</span>
                            <span class="discount">-20%</span>
                            <span class="final-price">119.99</span>
                        </div>
                        <div class="quantity">
                            <input type="number" class="qty-input" value="1" min="1">
                            <span class="stock-status" data-in-stock="true">In Stock</span>
                        </div>
                    </li>
                    <li class="cart-item" data-product-id="PRD456">
                        <div class="product-info">
                            <h3 class="product-name">Organic Cotton T-Shirt</h3>
                            <div class="product-meta">
                                <span class="sku">SKU-TS-456</span>
                                <span class="category">Apparel</span>
                            </div>
                            <div class="product-variant">
                                <span class="color" data-color-code="#FFFFFF">White</span>
                                <span class="size">Large</span>
                            </div>
                        </div>
                        <div class="pricing">
                            <span class="original-price">39.99</span>
                            <span class="final-price">39.99</span>
                        </div>
                        <div class="quantity">
                            <input type="number" class="qty-input" value="2" min="1">
                            <span class="stock-status" data-in-stock="true">In Stock</span>
                        </div>
                    </li>
                </ul>

                <!-- Applied Promotions -->
                <div class="promotions">
                    <div class="promo-item" data-code="SUMMER20">
                        <span class="code">SUMMER20</span>
                        <span class="description">Summer Sale 20% Off</span>
                        <span class="savings">-30.00</span>
                    </div>
                    <div class="promo-item" data-code="FREESHIP50">
                        <span class="code">FREESHIP50</span>
                        <span class="description">Free Shipping Over $50</span>
                        <span class="savings">-12.99</span>
                    </div>
                </div>
            </div>
        `;

        const customFormatters = {
            formatPrice: (value) => `$${parseFloat(value).toFixed(2)}`,
            formatDiscount: (value) => {
                if (!value) return null;
                const discount = parseFloat(value);
                return discount ? `${Math.abs(discount)}% off` : null;
            },
            formatSavings: (value) => {
                const amount = parseFloat(value);
                return `-$${Math.abs(amount).toFixed(2)}`;
            },
            extractColorCode: (_, element) => element.getAttribute('data-color-code'),
            formatStockStatus: (_, element) => {
                return element.getAttribute('data-in-stock') === 'true' ? 'In Stock' : 'Out of Stock';
            },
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
                                        name: 'formatPrice',
                                    },
                                },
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
                                                    name: 'formatPrice',
                                                },
                                            },
                                        },
                                        {
                                            selector: '.method',
                                            type: 'text',
                                            params: {
                                                variable: 'method',
                                                format: 'trim',
                                            },
                                        },
                                    ],
                                },
                            },
                            {
                                selector: '.tax',
                                type: 'object',
                                params: {
                                    variable: 'tax',
                                    properties: [
                                        {
                                            selector: '.amount',
                                            type: 'text',
                                            params: {
                                                variable: 'amount',
                                                format: {
                                                    type: 'custom',
                                                    name: 'formatPrice',
                                                },
                                            },
                                        },
                                        {
                                            selector: '.rate',
                                            type: 'text',
                                            params: {
                                                variable: 'rate',
                                                format: 'trim',
                                            },
                                        },
                                    ],
                                },
                            },
                            {
                                selector: '.total',
                                type: 'object',
                                params: {
                                    variable: 'total',
                                    properties: [
                                        {
                                            selector: '.amount',
                                            type: 'text',
                                            params: {
                                                variable: 'amount',
                                                format: {
                                                    type: 'custom',
                                                    name: 'formatPrice',
                                                },
                                            },
                                        },
                                        {
                                            selector: '.currency',
                                            type: 'text',
                                            params: {
                                                variable: 'currency',
                                                format: 'uppercase',
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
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
                                            variable: 'id',
                                        },
                                    },
                                    {
                                        selector: '.product-name',
                                        type: 'text',
                                        params: {
                                            variable: 'name',
                                            format: 'trim',
                                        },
                                    },
                                    {
                                        selector: '.sku',
                                        type: 'text',
                                        params: {
                                            variable: 'sku',
                                            format: 'trim',
                                        },
                                    },
                                    {
                                        selector: '.category',
                                        type: 'text',
                                        params: {
                                            variable: 'category',
                                            format: 'trim',
                                        },
                                    },
                                    {
                                        selector: '.product-variant',
                                        type: 'object',
                                        params: {
                                            variable: 'variant',
                                            properties: [
                                                {
                                                    selector: '.color',
                                                    type: 'text',
                                                    params: {
                                                        variable: 'color',
                                                        format: 'trim',
                                                    },
                                                },
                                                {
                                                    selector: '.color',
                                                    type: 'attribute',
                                                    params: {
                                                        attribute: 'data-color-code',
                                                        variable: 'colorCode',
                                                    },
                                                },
                                                {
                                                    selector: '.size',
                                                    type: 'text',
                                                    params: {
                                                        variable: 'size',
                                                        format: 'trim',
                                                    },
                                                },
                                            ],
                                        },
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
                                                            name: 'formatPrice',
                                                        },
                                                    },
                                                },
                                                {
                                                    selector: '.discount',
                                                    type: 'text',
                                                    params: {
                                                        variable: 'discount',
                                                        format: {
                                                            type: 'custom',
                                                            name: 'formatDiscount',
                                                        },
                                                        optional: true,
                                                    },
                                                },
                                                {
                                                    selector: '.final-price',
                                                    type: 'text',
                                                    params: {
                                                        variable: 'final',
                                                        format: {
                                                            type: 'custom',
                                                            name: 'formatPrice',
                                                        },
                                                    },
                                                },
                                            ],
                                        },
                                    },
                                    {
                                        selector: '.quantity',
                                        type: 'object',
                                        params: {
                                            variable: 'quantity',
                                            properties: [
                                                {
                                                    selector: '.qty-input',
                                                    type: 'attribute',
                                                    params: {
                                                        attribute: 'value',
                                                        variable: 'value',
                                                    },
                                                },
                                                {
                                                    selector: '.stock-status',
                                                    type: 'attribute',
                                                    params: {
                                                        attribute: 'data-in-stock',
                                                        variable: 'inStock',
                                                    },
                                                },
                                            ],
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },

                // Promotions
                {
                    selector: '.promotions',
                    type: 'list',
                    params: {
                        variable: 'promotions',
                        itemSelector: '.promo-item',
                        item: {
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: '',
                                        type: 'attribute',
                                        params: {
                                            attribute: 'data-code',
                                            variable: 'code',
                                        },
                                    },
                                    {
                                        selector: '.description',
                                        type: 'text',
                                        params: {
                                            variable: 'description',
                                            format: 'trim',
                                        },
                                    },
                                    {
                                        selector: '.savings',
                                        type: 'text',
                                        params: {
                                            variable: 'savings',
                                            format: {
                                                type: 'custom',
                                                name: 'formatSavings',
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result), customFormatters);
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                summary: {
                    subtotal: '$199.97',
                    shipping: {
                        cost: '$12.99',
                        method: 'Express Delivery (2-3 days)',
                    },
                    tax: {
                        amount: '$21.50',
                        rate: '(10%)',
                    },
                    total: {
                        amount: '$234.46',
                        currency: 'USD',
                    },
                },
                items: [
                    {
                        id: 'PRD123',
                        name: 'Premium Wireless Headphones',
                        sku: 'SKU-WH-123',
                        category: 'Electronics',
                        variant: {
                            color: 'Black',
                            colorCode: '#000000',
                            size: 'One Size',
                        },
                        pricing: {
                            original: '$149.99',
                            discount: '20% off',
                            final: '$119.99',
                        },
                        quantity: {
                            value: '1',
                            inStock: 'true',
                        },
                    },
                    {
                        id: 'PRD456',
                        name: 'Organic Cotton T-Shirt',
                        sku: 'SKU-TS-456',
                        category: 'Apparel',
                        variant: {
                            color: 'White',
                            colorCode: '#FFFFFF',
                            size: 'Large',
                        },
                        pricing: {
                            original: '$39.99',
                            discount: null,
                            final: '$39.99',
                        },
                        quantity: {
                            value: '2',
                            inStock: 'true',
                        },
                    },
                ],
                promotions: [
                    {
                        code: 'SUMMER20',
                        description: 'Summer Sale 20% Off',
                        savings: '-$30.00',
                    },
                    {
                        code: 'FREESHIP50',
                        description: 'Free Shipping Over $50',
                        savings: '-$12.99',
                    },
                ],
            },
        ]);
    });

    test('supports custom extraction handler helper methods', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
            <div class="product" data-id="123" data-category="electronics">
                <h2 class="name">Wireless Headphones</h2>
                <div class="details">
                    <span class="price" data-currency="USD" data-amount="99.99">$99.99</span>
                    <span class="stock" data-quantity="5">In Stock</span>
                    <div class="color-options">
                        <span data-color="red">Red</span>
                        <span data-color="blue">Blue</span>
                        <span data-color="green">Green</span>
                    </div>
                </div>
            </div>
        `;

        let price = { value: {} };
        let name = { value: '' };
        let stock = { value: '' };
        let colorOptions = {
            value: [],
        };
        const config = {
            extractions: [
                {
                    selector: '.name',
                    type: 'custom',
                    params: {
                        _ref: { name },
                        content: true,
                        handler: (element, content) => {
                            // Return a function to get content in callback
                            name.value = content;
                            return content;
                        },
                    },
                },
                {
                    selector: '.price',
                    type: 'custom',
                    params: {
                        _ref: { price },
                        handler: (element) => {
                            // Test getAttributes
                            const { 'data-currency': currency, 'data-amount': amount } = element.getAttributes(['data-currency', 'data-amount']);
                            price.value.currency = currency;
                            price.value.amount = parseFloat(amount);
                        },
                    },
                },
                {
                    selector: '.stock',
                    type: 'custom',
                    params: {
                        _ref: { stock },
                        content: true,
                        handler: (element, content) => {
                            stock.value = content;
                            return content;
                        },
                    },
                },
                {
                    selector: '.color-options span',
                    type: 'custom',
                    params: {
                        _ref: { colorOptions },
                        content: true,
                        handler: (element, content) => {
                            if (!content) {
                                colorOptions.value.push(element.getAttributeValue('data-color'));
                            }
                            return content;
                        },
                    },
                },
                {
                    selector: '.product',
                    type: 'custom',
                    params: {
                        variable: 'product',
                        _ref: { price, name, stock, colorOptions },
                        handler: (element) => {
                            // Get attributes first
                            const id = element.getAttributeValue('data-id');
                            const category = element.getAttributeValue('data-category');
                            return {
                                onEndTag: () => {
                                    // By this point, name and stock content should be collected
                                    return {
                                        id,
                                        category,
                                        name: name.value,
                                        price: price.value,
                                        stock: stock.value,
                                        color_options: colorOptions.value,
                                    };
                                },
                            };
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                product: {
                    id: '123',
                    category: 'electronics',
                    color_options: ['red', 'blue', 'green'],
                    name: 'Wireless Headphones',
                    price: {
                        currency: 'USD',
                        amount: 99.99,
                    },
                    stock: 'In Stock',
                },
            },
        ]);
    });

    test('supports chaining price and currency formatters', async () => {
        const context = createContextMock(
            {
                shopConfig: {
                    shop_currency: 'USD',
                },
            },
            { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false },
        );
        const html = `
            <div class="product">
                <span class="regular-price">$1234.56</span>
                <span class="sale-price">$99.99</span>
                <span class="cents-price">9999</span>
            </div>
        `;
        const config = {
            extractions: [
                {
                    selector: '.regular-price',
                    type: 'text',
                    params: {
                        variable: 'regular_price',
                        format: ['price', 'currency'],
                    },
                },
                {
                    selector: '.sale-price',
                    type: 'text',
                    params: {
                        variable: 'sale_price',
                        format: ['price', 'currency'],
                    },
                },
                {
                    selector: '.cents-price',
                    type: 'text',
                    params: {
                        variable: 'cents_price',
                        format: ['price_integer', 'currency'],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));
        expect(results).toEqual([
            {
                regular_price: {
                    currency: 'USD',
                    value: 1234.56,
                },
                sale_price: {
                    currency: 'USD',
                    value: 99.99,
                },
                cents_price: {
                    currency: 'USD',
                    value: 99.99,
                },
            },
        ]);
    });

    test('extracts nested lists with mixed types', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
        const html = `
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
                        <li class="item">
                            <span class="name">Laptop</span>
                            <ul class="specs">
                                <li class="spec">
                                    <span class="label">CPU</span>
                                    <span class="value">i7 12th Gen</span>
                                </li>
                                <li class="spec">
                                    <span class="label">RAM</span>
                                    <span class="value">16GB</span>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </div>
                <div class="department">
                    <h2>Clothing</h2>
                    <ul class="items">
                        <li class="item">
                            <span class="name">T-Shirt</span>
                            <ul class="specs">
                                <li class="spec">
                                    <span class="label">Size</span>
                                    <span class="value">Large</span>
                                </li>
                                <li class="spec">
                                    <span class="label">Color</span>
                                    <span class="value">Blue</span>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </div>
            </div>
        `;

        const config = {
            extractions: [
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
                                            variable: 'name',
                                        },
                                    },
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
                                                            params: {
                                                                variable: 'name',
                                                            },
                                                        },
                                                        {
                                                            selector: '.specs',
                                                            type: 'list',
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
                                                                                    variable: 'label',
                                                                                },
                                                                            },
                                                                            {
                                                                                selector: '.value',
                                                                                type: 'text',
                                                                                params: {
                                                                                    variable: 'value',
                                                                                },
                                                                            },
                                                                        ],
                                                                    },
                                                                },
                                                            },
                                                        },
                                                    ],
                                                },
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));

        expect(results).toEqual([
            {
                departments: [
                    {
                        name: 'Electronics',
                        items: [
                            {
                                name: 'Smartphone',
                                specifications: [
                                    { label: 'Screen', value: '6.1 inch' },
                                    { label: 'Battery', value: '4000mAh' },
                                ],
                            },
                            {
                                name: 'Laptop',
                                specifications: [
                                    { label: 'CPU', value: 'i7 12th Gen' },
                                    { label: 'RAM', value: '16GB' },
                                ],
                            },
                        ],
                    },
                    {
                        name: 'Clothing',
                        items: [
                            {
                                name: 'T-Shirt',
                                specifications: [
                                    { label: 'Size', value: 'Large' },
                                    { label: 'Color', value: 'Blue' },
                                ],
                            },
                        ],
                    },
                ],
            },
        ]);
    });

    test('should extract data from table with specific selector', async () => {
        const context = createContextMock({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: true });
        const html = `
            <div id="table805907288" class="table section customer-service-table border-black "> 
                <div> 
                <table width="100%" cellspacing="0" cellpadding="1" border="1"> 
                <tbody> 
                    <tr> 
                    <th style="text-align: center;">ORDER TOTAL<br /> </th> 
                    <th style="text-align: center;">STANDARD SHIPPING<br /> Arrives in 4-5 Business Days<br /> Personalized items add 2 days</th> 
                    <th style="text-align: center;">NEXT DAY SHIPPING<br /> +$26 to Standard Fee<br /> Order by 4pm PT Mon-Fri</th> 
                    </tr> 
                    <tr> 
                    <td>Up to $15<br /> </td> 
                    <td style="text-align: center;">$5.95</td> 
                    <td style="text-align: center;">$31.95<br /> </td> 
                    </tr> 
                    <tr> 
                    <td>$15.01-$25.00<br /> </td> 
                    <td style="text-align: center;">$7.00</td> 
                    <td style="text-align: center;">$33.00<br /> </td> 
                    </tr> 
                    <tr> 
                    <td>$25.01-$45.00<br /> </td> 
                    <td style="text-align: center;">$9.50</td> 
                    <td style="text-align: center;">$35.50<br /> </td> 
                    </tr> 
                    <tr> 
                    <td>$45.01-$65.00</td> 
                    <td style="text-align: center;">$12.95</td> 
                    <td style="text-align: center;">$38.95</td> 
                    </tr> 
                    <tr> 
                    <td>$65.01-$90.00</td> 
                    <td style="text-align: center;">$16.00</td> 
                    <td style="text-align: center;">$42.00<br /> </td> 
                    </tr> 
                    <tr> 
                    <td>$90.01-$125.00</td> 
                    <td style="text-align: center;">$19.00</td> 
                    <td style="text-align: center;">$45.00</td> 
                    </tr> 
                    <tr> 
                    <td>$125.01-$200.00</td> 
                    <td style="text-align: center;">$24.00</td> 
                    <td style="text-align: center;">$50.00<br /> </td> 
                    </tr> 
                    <tr> 
                    <td>$200.01-$300.00</td> 
                    <td style="text-align: center;">$29.00</td> 
                    <td style="text-align: center;">$55.00</td> 
                    </tr> 
                    <tr> 
                    <td>$300.01 and over</td> 
                    <td style="text-align: center;">add 10% of merchandise total<br /> </td> 
                    <td style="text-align: center;">add 10% of merchandise total + $26.00</td> 
                    </tr> 
                </tbody> 
                </table> 
                </div> 
            </div> 
            <!-- table118628672 (To ensure that the table with different class is not picked up) -->
            <div id="table1186286725" class="table section customer-service-table  "> 
            <div> 
            <table cellspacing="0" cellpadding="1" border="1" width="100%"> 
            <tbody> 
                <tr> 
                <td><b>DESTINATION&nbsp;</b><br /> </td> 
                <td><b>STANDARD SHIPPING</b></td> 
                <td><b>ARRIVES</b></td> 
                </tr> 
                <tr> 
                <td>Alaska</td> 
                <td>Add $20 to standard rate</td> 
                <td>5 business days</td> 
                </tr> 
                <tr> 
                <td>Hawaii</td> 
                <td>Add $20 to standard rate<br /> </td> 
                <td>5 business days</td> 
                </tr> 
                <tr> 
                <td>U.S. Territories</td> 
                <td>Add $20 to standard rate</td> 
                <td>10-15 business days</td> 
                </tr> 
            </tbody> 
            </table> 
            </div> 
            </div> 
        `;

        const config = {
            extractions: [
                {
                    selector: '#table805907288 > div > table',
                    type: 'table',
                    params: {
                        variable: 'tableData',
                        headers: [
                            {
                                selector: 'tbody tr:first-child th',
                                type: 'text',
                                params: {
                                    format: 'trim',
                                },
                            },
                        ],
                        rowSelector: 'tbody tr:not(:first-child)',
                        columns: [
                            {
                                selector: 'td:nth-child(1)',
                                type: 'text',
                                params: {
                                    variable: 'orderTotal',
                                    format: 'trim',
                                },
                            },
                            {
                                selector: 'td:nth-child(2)',
                                type: 'text',
                                params: {
                                    variable: 'standardShipping',
                                    format: 'trim',
                                },
                            },
                            {
                                selector: 'td:nth-child(3)',
                                type: 'text',
                                params: {
                                    variable: 'nextDayShipping',
                                    format: 'trim',
                                },
                            },
                        ],
                    },
                },
            ],
        };

        const results = [];
        const extractor = await createHTMLExtractor(context, config, (result) => results.push(result));
        await extractor.process(new Response(html));
        expect(results).toHaveLength(1);
        expect(results[0]).toEqual({
            tableData: {
                headers: [
                    'ORDER TOTAL',
                    'STANDARD SHIPPING Arrives in 4-5 Business Days Personalized items add 2 days',
                    'NEXT DAY SHIPPING +$26 to Standard Fee Order by 4pm PT Mon-Fri',
                ],
                rows: [
                    { orderTotal: 'Up to $15', standardShipping: '$5.95', nextDayShipping: '$31.95' },
                    { orderTotal: '$15.01-$25.00', standardShipping: '$7.00', nextDayShipping: '$33.00' },
                    { orderTotal: '$25.01-$45.00', standardShipping: '$9.50', nextDayShipping: '$35.50' },
                    { orderTotal: '$45.01-$65.00', standardShipping: '$12.95', nextDayShipping: '$38.95' },
                    { orderTotal: '$65.01-$90.00', standardShipping: '$16.00', nextDayShipping: '$42.00' },
                    { orderTotal: '$90.01-$125.00', standardShipping: '$19.00', nextDayShipping: '$45.00' },
                    { orderTotal: '$125.01-$200.00', standardShipping: '$24.00', nextDayShipping: '$50.00' },
                    { orderTotal: '$200.01-$300.00', standardShipping: '$29.00', nextDayShipping: '$55.00' },
                    { orderTotal: '$300.01 and over', standardShipping: 'add 10% of merchandise total', nextDayShipping: 'add 10% of merchandise total + $26.00' },
                ],
            },
        });
    });
});

describe('HTTP Integration', () => {
    const mockContext = createContextMockWithFetch({}, { ENABLE_HTML_REWRITER_DEBUG_LOGGING: false });
    const mockHTML = `
        <div class="product">
            <h1 class="title">Gaming Mouse</h1>
            <div class="price">$99.99</div>
            <ul class="specs">
                <li class="spec">
                    <span class="label">DPI</span>
                    <span class="value">16000</span>
                </li>
                <li class="spec">
                    <span class="label">Buttons</span>
                    <span class="value">8</span>
                </li>
            </ul>
        </div>
    `;

    test('extracts data from GET request', async () => {
        createFetchMock().get('/').reply(200, mockHTML, { 'content-type': 'text/html' });

        const result = await extractFromGet(mockContext, 'https://awesome.site/', {
            extractorConfig: {
                extractions: [
                    {
                        selector: '.product',
                        type: 'object',
                        params: {
                            properties: [
                                {
                                    selector: '.title',
                                    type: 'text',
                                    params: {
                                        variable: 'name',
                                    },
                                },
                                {
                                    selector: '.price',
                                    type: 'text',
                                    params: {
                                        variable: 'price',
                                        format: 'price',
                                    },
                                },
                                {
                                    selector: '.specs',
                                    type: 'list',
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
                                                            variable: 'label',
                                                        },
                                                    },
                                                    {
                                                        selector: '.value',
                                                        type: 'text',
                                                        params: {
                                                            variable: 'value',
                                                        },
                                                    },
                                                ],
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        });

        expect(result).toEqual([
            {
                name: 'Gaming Mouse',
                price: 99.99,
                specifications: [
                    { label: 'DPI', value: '16000' },
                    { label: 'Buttons', value: '8' },
                ],
            },
        ]);
    });

    test('extracts data from POST request with JSON payload', async () => {
        createFetchMock().post('/').reply(200, mockHTML, { 'content-type': 'text/html' });

        const result = await extractFromPost(mockContext, 'https://awesome.site/', {
            requestConfig: {
                json: {
                    category: 'gaming',
                    sort: 'price',
                },
            },
            extractorConfig: {
                extractions: [
                    {
                        selector: '.product',
                        type: 'object',
                        params: {
                            properties: [
                                {
                                    selector: '.title',
                                    type: 'text',
                                    params: {
                                        variable: 'name',
                                    },
                                },
                                {
                                    selector: '.price',
                                    type: 'text',
                                    params: {
                                        variable: 'price',
                                        format: 'price',
                                    },
                                },
                                {
                                    selector: '.specs',
                                    type: 'list',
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
                                                            variable: 'label',
                                                        },
                                                    },
                                                    {
                                                        selector: '.value',
                                                        type: 'text',
                                                        params: {
                                                            variable: 'value',
                                                        },
                                                    },
                                                ],
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        });

        expect(result).toEqual([
            {
                name: 'Gaming Mouse',
                price: 99.99,
                specifications: [
                    { label: 'DPI', value: '16000' },
                    { label: 'Buttons', value: '8' },
                ],
            },
        ]);
    });

    test('extracts data with custom formatters', async () => {
        createFetchMock().get('/').reply(200, mockHTML);

        const customFormatters = {
            addUnit: (value, options = {}) => `${value}${options.unit || ''}`,
        };

        const configWithFormatters = {
            extractions: [
                {
                    selector: '.specs',
                    type: 'list',
                    params: {
                        variable: 'specs',
                        itemSelector: '.spec',
                        item: {
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: '.label',
                                        type: 'text',
                                        params: {
                                            variable: 'name',
                                        },
                                    },
                                    {
                                        selector: '.value',
                                        type: 'text',
                                        params: {
                                            variable: 'value',
                                            format: {
                                                type: 'custom',
                                                name: 'addUnit',
                                                options: { unit: ' DPI' },
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        };

        const result = await extractFromGet(mockContext, 'https://awesome.site/', {
            extractorConfig: {
                extractions: configWithFormatters.extractions,
                customFormatters,
            },
        });

        expect(result).toEqual([
            {
                specs: [
                    { name: 'DPI', value: '16000 DPI' },
                    { name: 'Buttons', value: '8 DPI' },
                ],
            },
        ]);
    });

    test('handles HTTP errors gracefully', async () => {
        createFetchMock().get('/').reply(501, { success: 'not ok' });

        await expect(
            extractFromGet(mockContext, 'https://awesome.site/', {
                extractorConfig: {
                    extractions: [
                        {
                            selector: '.product',
                            type: 'object',
                            params: {
                                properties: [
                                    {
                                        selector: '.title',
                                        type: 'text',
                                        params: {
                                            variable: 'name',
                                        },
                                    },
                                    {
                                        selector: '.price',
                                        type: 'text',
                                        params: {
                                            variable: 'price',
                                            format: 'price',
                                        },
                                    },
                                    {
                                        selector: '.specs',
                                        type: 'list',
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
                                                                variable: 'label',
                                                            },
                                                        },
                                                        {
                                                            selector: '.value',
                                                            type: 'text',
                                                            params: {
                                                                variable: 'value',
                                                            },
                                                        },
                                                    ],
                                                },
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    ],
                },
            }),
        ).rejects.toEqual({
            status: 501,
            body: JSON.stringify({ success: 'not ok' }),
        });
    });
});
