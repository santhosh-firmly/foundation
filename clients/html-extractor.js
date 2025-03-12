import { decode } from 'html-entities';

import { getLogger } from '../utils/log.js';
import { tryConsume } from '../utils/stream.js';

import { htmlGetAttribute, htmlGetMultipleAttribute } from './html-client.js';
import { get, post, put, patch, del } from './http-client.js';

let logger;

const EXTRACTION_TYPES = {
    TEXT: 'text',
    ATTRIBUTE: 'attribute',
    OBJECT: 'object',
    LIST: 'list',
    TABLE: 'table',
    CUSTOM: 'custom',
    EXISTS: 'exists',
};

const FORMAT_TYPES = {
    TRIM: 'trim',
    CAPITALIZE: 'capitalize',
    DATE: 'date',
    UPPERCASE: 'uppercase',
    LOWERCASE: 'lowercase',
    FREE_TO_ZERO: 'free_to_zero',
    PRICE: 'price',
    PRICE_INTEGER: 'price_integer',
    CURRENCY: 'currency',
    CUSTOM: 'custom',
};

function handleArrayFormat(context, value, formats, customFormatters) {
    return formats.reduce((val, fmt) => formatValue(context, val, fmt, customFormatters), value);
}

function handleObjectFormat(context, value, format, customFormatters) {
    if (format.type === FORMAT_TYPES.CUSTOM && format.name && customFormatters[format.name]) {
        return customFormatters[format.name](value, format.options);
    }
    return formatValue(context, value, format.type, customFormatters);
}

function handlePriceFormat(value) {
    if (typeof value === 'string') {
        return parseFloat(value.replaceAll(/[^\d.]/g, ''));
    }
    return value;
}

function handlePriceIntegerFormat(value) {
    const numericValue = typeof value === 'string' ? parseFloat(value.replaceAll(/[^\d.]/g, '')) : value;
    return numericValue / 100;
}

function handleCurrencyFormat(context, value) {
    const currency = context?.shopConfig?.shop_currency || 'USD';
    const numericValue = typeof value === 'string' ? parseFloat(value.replaceAll(/[^\d.]/g, '')) : value;

    return {
        currency,
        value: numericValue,
    };
}

function formatValue(context, value, format, customFormatters = {}) {
    if (!format) return value;

    if (Array.isArray(format)) {
        return handleArrayFormat(context, value, format, customFormatters);
    }

    if (typeof format === 'object') {
        return handleObjectFormat(context, value, format, customFormatters);
    }

    switch (format) {
        case FORMAT_TYPES.TRIM:
            return value?.trim();
        case FORMAT_TYPES.CAPITALIZE:
            return value?.charAt(0).toUpperCase() + value?.slice(1).toLowerCase();
        case FORMAT_TYPES.DATE:
            return new Date(value)?.toISOString();
        case FORMAT_TYPES.UPPERCASE:
            return value?.toUpperCase();
        case FORMAT_TYPES.LOWERCASE:
            return value?.toLowerCase();
        case FORMAT_TYPES.PRICE:
            return handlePriceFormat(value);
        case FORMAT_TYPES.PRICE_INTEGER:
            return handlePriceIntegerFormat(value);
        case FORMAT_TYPES.CURRENCY:
            return handleCurrencyFormat(context, value);
        case FORMAT_TYPES.FREE_TO_ZERO:
            return value.toLowerCase().includes('free') ? 0 : value;
        default:
            return value;
    }
}
function createExistsHandler(extraction, callback) {
    return {
        element(element) {
            logger.debug('Exists handler: element found', { selector: extraction.selector });
            element.onEndTag(() => {
                if (extraction.params?.variable) {
                    callback({ [extraction.params.variable]: true });
                } else {
                    callback({ exists: true });
                }
            });
        },
    };
}

function createTextHandler(context, extraction, callback, customFormatters = {}) {
    return {
        parts: [],
        element(element) {
            logger.debug('Text handler: element start', { selector: extraction.selector });
            this.parts = [];
            element.onEndTag(() => {
                const text = decode(this.parts.join(''));
                const formattedText = formatValue(context, text, extraction.params?.format, customFormatters);
                logger.debug('Text handler: element end', { text, formattedText, selector: extraction.selector });
                if (extraction.params?.variable) {
                    callback({ [extraction.params.variable]: formattedText });
                } else {
                    callback(formattedText);
                }
            });
        },
        text({ text }) {
            this.parts.push(text);
        },
    };
}

const createAttributeHandler = (context, extraction, callback, customFormatters = {}) => {
    const { params } = extraction;
    const { attribute } = params;
    return {
        selector: params.selector,
        element(element) {
            const attrValue = decode(element.getAttribute(attribute));
            const formattedValue = formatValue(context, attrValue, params?.format, customFormatters);
            if (params?.variable) {
                callback({ [params.variable]: formattedValue });
            } else {
                callback(formattedValue);
            }
        },
        properties: [
            {
                selector: params.selector,
                handler: {
                    element(element) {
                        const attrValue = decode(element.getAttribute(attribute));
                        const formattedValue = formatValue(context, attrValue, params?.format, customFormatters);
                        if (params?.variable) {
                            callback({ [params.variable]: formattedValue });
                        } else {
                            callback(formattedValue);
                        }
                    },
                },
            },
        ],
    };
};

function createObjectHandler(context, extraction, callback, customFormatters = {}) {
    let result = {};
    let propertiesCollected = 0;
    let hasStarted = false;
    let hasEnded = false;
    // Count required properties (non-optional ones)
    let expectedProperties = extraction.params.properties.filter((prop) => !prop.params?.optional).length;

    // Track which properties have been collected
    const collectedProps = new Set();

    return {
        element(element) {
            logger.debug('Object handler: element start', {
                selector: extraction.selector,
                hasStarted,
                propertiesCollected,
                extraction,
            });
            // Reset state for new element
            result = {};
            propertiesCollected = 0;
            hasStarted = true;
            hasEnded = false;
            collectedProps.clear();

            element.onEndTag(() => {
                // Handle any optional properties that weren't found
                extraction.params.properties.forEach((prop, index) => {
                    if (!collectedProps.has(index)) {
                        const propName = prop.variable ?? prop.params?.variable;
                        // If the property wasn't collected and it's optional, skip incrementing propertiesCollected
                        if (propName && prop.params?.optional) {
                            result[propName] = null;
                        }
                    }
                });

                logger.debug('Object handler: element end', {
                    selector: extraction.selector,
                    hasStarted,
                    hasEnded,
                    propertiesCollected,
                    expectedProperties,
                    result,
                });
                if (!hasEnded && propertiesCollected === expectedProperties) {
                    hasEnded = true;
                    const finalResult = extraction.params?.variable ? { [extraction.params.variable]: result } : result;
                    callback(finalResult);
                }
            });
        },
        properties: extraction.params.properties.map((prop, index) => ({
            selector: prop.selector,
            handler: createHandler(
                context,
                prop,
                (value) => {
                    logger.debug('Object handler: property value', {
                        selector: prop.selector,
                        variable: prop.variable ?? prop.params?.variable,
                        value,
                        hasStarted,
                        hasEnded,
                    });
                    if (hasStarted && !hasEnded) {
                        const propValue = typeof value === 'object' ? Object.values(value)[0] : value;
                        const propName = prop.variable ?? prop.params?.variable;
                        if (propName) {
                            result[propName] = propValue;
                            if (!prop.params?.optional) {
                                propertiesCollected++;
                            }
                            collectedProps.add(index);
                        }
                    }
                },
                customFormatters,
            ),
        })),
    };
}

function createListHandler(context, extraction, callback, customFormatters = {}) {
    let items = [];

    return {
        element(element) {
            logger.debug('List handler: element start', { selector: extraction.selector });
            element.onEndTag(() => {
                logger.debug('List handler: element end', { selector: extraction.selector, items });
                if (extraction.params?.variable) {
                    callback({ [extraction.params.variable]: items });
                } else {
                    callback(items);
                }
                items = [];
            });
        },
        itemHandler: {
            selector: extraction.params.itemSelector,
            handler: createHandler(
                context,
                extraction.params.item,
                (value) => {
                    logger.debug('List handler: item value', {
                        selector: extraction.params.itemSelector,
                        value,
                    });
                    // Only unwrap values if they're from a variable-based extraction
                    if (typeof value === 'object' && !Array.isArray(value)) {
                        const keys = Object.keys(value);
                        if (keys.length === 1 && extraction.params.item.params?.variable === keys[0]) {
                            items.push(value[keys[0]]);
                            return;
                        }
                    }
                    items.push(value);
                },
                customFormatters,
            ),
        },
    };
}

function createTableHandler(context, extraction, callback, customFormatters = {}) {
    const table = {
        headers: [],
        rows: [],
    };
    let currentRow = null;

    return {
        element(element) {
            logger.debug('Table handler: element start', { selector: extraction.selector });
            element.onEndTag(() => {
                logger.debug('Table handler: element end', { selector: extraction.selector, table });
                if (extraction.params?.variable) {
                    callback({ [extraction.params.variable]: table });
                } else {
                    callback(table);
                }
            });
        },
        headerHandler: extraction.params.headers.map((header) => ({
            selector: header.selector,
            handler: createHandler(
                context,
                header,
                (value) => {
                    logger.debug('Table handler: header', { selector: header.selector, value });
                    table.headers.push(value);
                },
                customFormatters,
            ),
        })),
        rowHandler: {
            selector: extraction.params.rowSelector,
            handler: {
                element(element) {
                    logger.debug('Table handler: row start', { selector: extraction.params.rowSelector });
                    currentRow = {};
                    element.onEndTag(() => {
                        logger.debug('Table handler: row end', { selector: extraction.params.rowSelector, currentRow });
                        if (Object.keys(currentRow).length > 0) {
                            table.rows.push(currentRow);
                            currentRow = null;
                        }
                    });
                },
            },
        },
        columnHandlers: extraction.params.columns.map((column) => ({
            selector: column.selector,
            handler: createHandler(
                context,
                column,
                (value) => {
                    logger.debug('Table handler: column', { selector: column.selector, value });
                    if (currentRow) {
                        currentRow = { ...currentRow, ...value };
                    }
                },
                customFormatters,
            ),
        })),
    };
}

function resetAllRefs(refs) {
    for (const ref in refs) {
        if (refs[ref].value) {
            if (typeof refs[ref].value === 'object') {
                resetAllRefs(refs[ref].value);
            } else if (Array.isArray(refs[ref].value)) {
                refs[ref].value = [];
            } else {
                refs[ref].value = '';
            }
        }
    }
}

function addAttributeHelpers(element) {
    element.getAttributeValue = (name) => {
        let value;
        htmlGetAttribute(name, (result) => {
            value = result;
        }).element(element);
        return value;
    };

    element.getAttributes = (names) => {
        let values;
        htmlGetMultipleAttribute(names, (result) => {
            values = result;
        }).element(element);
        return values;
    };
}

function handleCallbackResult(result, variable, callback) {
    if (variable) {
        callback({ [variable]: result });
    } else {
        callback(result);
    }
}

function createCustomHandler(context, extraction, callback, customFormatters = {}) {
    if (!extraction.params?.handler || typeof extraction.params.handler !== 'function') {
        throw new Error('Custom extraction type requires a handler function in params');
    }

    return {
        content: [],
        element(element) {
            logger.debug('Custom handler: element start', { selector: extraction.selector });
            resetAllRefs(extraction.params._ref);

            addAttributeHelpers(element);

            let handlerResult = extraction.params.handler(element);

            element.onEndTag(() => {
                if (extraction.params?.content) {
                    handlerResult = extraction.params.handler(null, decode(this.content.join('')));
                }

                if (handlerResult?.onEndTag) {
                    handlerResult = handlerResult.onEndTag();
                }

                const formattedResult = formatValue(context, handlerResult, extraction.params?.format, customFormatters);
                handleCallbackResult(formattedResult, extraction.params?.variable, callback);
            });
        },
        text({ text }) {
            if (this.content) {
                this.content.push(text);
            }
        },
    };
}

function createHandler(context, extraction, callback, customFormatters = {}) {
    logger.debug('Creating handler', { type: extraction.type, selector: extraction.selector });
    switch (extraction.type) {
        case EXTRACTION_TYPES.TEXT:
            return createTextHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.ATTRIBUTE:
            return createAttributeHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.OBJECT:
            return createObjectHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.LIST:
            return createListHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.TABLE:
            return createTableHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.CUSTOM:
            return createCustomHandler(context, extraction, callback, customFormatters);
        case EXTRACTION_TYPES.EXISTS:
            return createExistsHandler(extraction, callback);
        default:
            throw new Error(`Unknown extraction type: ${extraction.type}`);
    }
}

const registerObjectHandlers = (rewriter, extraction, properties) => {
    logger.debug('Registering object property handlers', {
        selector: extraction.selector,
        properties: properties.map((p) => p.selector),
    });

    properties.forEach((prop) => {
        const fullSelector = `${extraction.selector} ${prop.selector}`;
        logger.debug('Registering object property handler', {
            parentSelector: extraction.selector,
            propertySelector: prop.selector,
            fullSelector,
        });

        if (prop.handler.properties) {
            prop.handler.properties.forEach((nestedProp) => {
                const nestedSelector = `${prop.selector} ${nestedProp.selector}`;
                rewriter.on(nestedSelector, nestedProp.handler);
            });
        }
        if (prop.handler.itemHandler) {
            registerListHandlers(rewriter, extraction, prop.handler.itemHandler, fullSelector);
        }

        rewriter.on(fullSelector, prop.handler);
    });
};

const registerListHandlers = (rewriter, extraction, itemHandler, parentSelector = '') => {
    logger.debug('Registering list item handler', {
        selector: extraction.selector,
        itemSelector: itemHandler.selector,
        parentSelector,
    });

    const fullItemSelector = parentSelector ? `${parentSelector} ${itemHandler.selector}` : `${extraction.selector} ${itemHandler.selector}`;
    rewriter.on(fullItemSelector, itemHandler.handler);

    if (!itemHandler.handler.properties) return;

    logger.debug('Registering list item property handlers', {
        selector: itemHandler.selector,
        properties: itemHandler.handler.properties.map((p) => p.selector),
    });

    itemHandler.handler.properties.forEach((prop) => {
        const fullSelector = `${fullItemSelector} ${prop.selector}`;

        // Register the property handler
        rewriter.on(fullSelector, prop.handler);

        // If this property has nested properties, register them
        if (prop.handler.properties) {
            prop.handler.properties.forEach((nestedProp) => {
                const nestedSelector = `${fullSelector} ${nestedProp.selector}`;
                rewriter.on(nestedSelector, nestedProp.handler);
            });
        }

        // If this property is a list, recursively register its handlers
        if (prop.handler.itemHandler) {
            registerListHandlers(rewriter, extraction, prop.handler.itemHandler, fullSelector);
        }
    });
};

const registerTableHandlers = (rewriter, extraction, handler) => {
    if (handler.headerHandler) {
        logger.debug('Registering table header handlers', {
            selector: extraction.selector,
            headers: handler.headerHandler.map((h) => h.selector),
            headerSelectors: handler.headerHandler.map((h) => `${extraction.selector} ${h.selector}`),
        });
        handler.headerHandler.forEach((header) => {
            const headerSelector = `${extraction.selector} ${header.selector}`;
            rewriter.on(headerSelector, header.handler);
        });
    }

    if (handler.rowHandler) {
        logger.debug('Registering table row handler', {
            selector: extraction.selector,
            rowSelector: `${extraction.selector} ${handler.rowHandler.selector}`,
        });
        const rowSelector = `${extraction.selector} ${handler.rowHandler.selector}`;
        rewriter.on(rowSelector, handler.rowHandler.handler);
    }

    if (handler.columnHandlers) {
        logger.debug('Registering table column handlers', {
            selector: extraction.selector,
            columns: handler.columnHandlers.map((c) => c.selector),
            columnSelectors: handler.columnHandlers.map((c) => `${extraction.selector} ${handler.rowHandler.selector} ${c.selector}`),
        });
        handler.columnHandlers.forEach((column) => {
            const columnSelector = `${extraction.selector} ${handler.rowHandler.selector} ${column.selector}`;
            rewriter.on(columnSelector, column.handler);
        });
    }
};

function registerHandlers(rewriter, extraction, handler) {
    if (!rewriter || !extraction || !handler) return;

    logger.debug('Registering handlers', {
        type: extraction.type,
        selector: extraction.selector,
    });

    rewriter.on(extraction.selector, handler);

    if (extraction.type === EXTRACTION_TYPES.OBJECT && handler.properties) {
        registerObjectHandlers(rewriter, extraction, handler.properties);
        return;
    }

    if (extraction.type === EXTRACTION_TYPES.LIST && handler.itemHandler) {
        registerListHandlers(rewriter, extraction, handler.itemHandler);
        return;
    }

    if (extraction.type === EXTRACTION_TYPES.TABLE) {
        registerTableHandlers(rewriter, extraction, handler);
    }
}

export async function createHTMLExtractor(context, config, callback, customFormatters = {}) {
    logger = getLogger('HTMLRewriter');
    if (!context.env?.ENABLE_HTML_REWRITER_DEBUG_LOGGING) {
        logger.debug = () => {};
    }
    logger.debug('Creating HTMLRewriter', { config });
    const rewriter = new HTMLRewriter();
    const results = {};

    // Create a wrapper callback that accumulates results
    const wrapperCallback = (result) => {
        if (result && typeof result === 'object') {
            Object.assign(results, result);
        }
    };

    for (const extraction of config.extractions) {
        const handler = createHandler(context, extraction, wrapperCallback, customFormatters);
        registerHandlers(rewriter, extraction, handler);
    }

    return {
        async process(response) {
            let start = performance.now();
            logger.debug('Starting HTML processing', { start });
            const transformedResponse = rewriter.transform(response);
            await tryConsume(transformedResponse.body);
            let end = performance.now();
            logger.debug('Finished HTML processing', { start, end, timeTaken: end - start });
            callback(results);
            return transformedResponse;
        },
    };
}

/**
 * Helper function to make an HTTP request and process the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.requestConfig.headers] - Request headers
 * @param {Object} [options.requestConfig.json] - JSON payload for POST/PUT requests
 * @param {Object} [options.requestConfig.formData] - Form data for POST requests
 * @param {string} [options.requestConfig.body] - Raw request body
 * @param {boolean} [options.requestConfig.noCookieJar] - Whether to skip cookie handling
 * @param {boolean} [options.requestConfig.noUserAgent] - Whether to skip User-Agent header
 * @param {string} [options.requestConfig.proxyThrough] - Proxy configuration
 * @param {Function} requestFn - The HTTP request function to use (get, post, etc.)
 * @returns {Promise<Object>} The extracted data
 */
async function extractFromRequest(context, url, options, requestFn) {
    const { extractorConfig, requestConfig } = options;
    const { extractions, customFormatters = {} } = extractorConfig;

    const response = await requestFn(context, url, {
        ...requestConfig,
        processResponse: false,
    });

    if (!response.ok) {
        const error = {
            status: response.status,
            body: await response.text(),
        };
        throw error;
    }

    const results = [];
    const extractor = await createHTMLExtractor(context, { extractions }, (result) => results.push(result), customFormatters);
    await extractor.process(response);

    return results;
}

/**
 * Makes a GET request and processes the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.requestConfig - Request configuration
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.headers] - Request headers
 * @returns {Promise<Object>} The extracted data
 */
export async function extractFromGet(context, url, options = {}) {
    return extractFromRequest(context, url, options, get);
}

/**
 * Makes a POST request and processes the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.requestConfig - Request configuration
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.headers] - Request headers
 * @param {Object} [options.json] - JSON payload
 * @param {Object} [options.formData] - Form data
 * @returns {Promise<Object>} The extracted data
 */
export async function extractFromPost(context, url, options = {}) {
    return extractFromRequest(context, url, options, post);
}

/**
 * Makes a PUT request and processes the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.requestConfig - Request configuration
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.headers] - Request headers
 * @param {Object} [options.json] - JSON payload
 * @returns {Promise<Object>} The extracted data
 */
export async function extractFromPut(context, url, options = {}) {
    return extractFromRequest(context, url, options, put);
}

/**
 * Makes a PATCH request and processes the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.requestConfig - Request configuration
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.headers] - Request headers
 * @param {Object} [options.json] - JSON payload
 * @returns {Promise<Object>} The extracted data
 */
export async function extractFromPatch(context, url, options = {}) {
    return extractFromRequest(context, url, options, patch);
}

/**
 * Makes a DELETE request and processes the response through the HTML extractor.
 *
 * @param {Object} context - The context object containing environment and configuration
 * @param {string} url - The URL to request
 * @param {Object} options - The combined options for request and extraction
 * @param {Object} options.requestConfig - Request configuration
 * @param {Object} options.extractorConfig - Configuration for the HTML extractor
 * @param {Array} options.extractorConfig.extractions - The extraction rules
 * @param {Object} [options.extractorConfig.customFormatters] - Custom formatters for value transformation
 * @param {Object} [options.headers] - Request headers
 * @returns {Promise<Object>} The extracted data
 */
export async function extractFromDelete(context, url, options = {}) {
    return extractFromRequest(context, url, options, del);
}
