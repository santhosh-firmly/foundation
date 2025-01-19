import { decode } from 'html-entities';

import { getLogger } from '../utils/log.js';
import { tryConsume } from '../utils/stream.js';

let logger;

const EXTRACTION_TYPES = {
    TEXT: 'text',
    ATTRIBUTE: 'attribute',
    OBJECT: 'object',
    LIST: 'list',
    TABLE: 'table',
};

const FORMAT_TYPES = {
    TRIM: 'trim',
    CAPITALIZE: 'capitalize',
    DATE: 'date',
    UPPERCASE: 'uppercase',
    CUSTOM: 'custom',
};

const formatValue = (value, format, customFormatters = {}) => {
    if (!format) return value;

    // Handle array of formats
    if (Array.isArray(format)) {
        return format.reduce((val, fmt) => formatValue(val, fmt, customFormatters), value);
    }

    // Handle format object with type and options
    if (typeof format === 'object') {
        if (format.type === FORMAT_TYPES.CUSTOM && format.name && customFormatters[format.name]) {
            return customFormatters[format.name](value, format.options);
        }
        const formatType = format.type;
        return formatValue(value, formatType, customFormatters);
    }

    // Handle standard format types
    switch (format) {
        case FORMAT_TYPES.TRIM:
            return value?.trim();
        case FORMAT_TYPES.CAPITALIZE:
            return value?.charAt(0).toUpperCase() + value?.slice(1).toLowerCase();
        case FORMAT_TYPES.DATE:
            return new Date(value)?.toISOString();
        case FORMAT_TYPES.UPPERCASE:
            return value?.toUpperCase();
        default:
            return value;
    }
};

function createTextHandler(context, extraction, callback, customFormatters = {}) {
    return {
        parts: [],
        element(element) {
            logger.debug('Text handler: element start', { selector: extraction.selector });
            this.parts = [];
            element.onEndTag(() => {
                const text = decode(this.parts.join(''));
                const formattedText = formatValue(text, extraction.params?.format, customFormatters);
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

function createAttributeHandler(context, extraction, callback, customFormatters = {}) {
    return {
        element(element) {
            logger.debug('Attribute handler: element start', { selector: extraction.selector });
            const attrValue = decode(element.getAttribute(extraction.params?.attribute));
            const formattedValue = formatValue(attrValue, extraction.params?.format, customFormatters);
            logger.debug('Attribute handler: element end', { attrValue, formattedValue, selector: extraction.selector });
            if (extraction.params?.variable) {
                callback({ [extraction.params.variable]: formattedValue });
            } else {
                callback(formattedValue);
            }
        },
    };
}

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
    const items = [];
    let currentItem = null;
    let currentText = '';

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
            });
        },
        itemHandler: {
            selector: extraction.params.itemSelector,
            handler: {
                element(element) {
                    logger.debug('List handler: item start', { selector: extraction.params.itemSelector });
                    currentItem = {};
                    currentText = '';
                    // Handle attributes on the item element itself
                    extraction.params.item.params?.properties?.forEach((prop) => {
                        if (prop.type === EXTRACTION_TYPES.ATTRIBUTE && prop.selector === extraction.params.itemSelector) {
                            const attrValue = decode(element.getAttribute(prop.params?.attribute));
                            const formattedValue = formatValue(attrValue, prop.params?.format, customFormatters);
                            if (prop.params?.variable) {
                                currentItem[prop.params.variable] = formattedValue;
                            }
                        }
                    });
                    element.onEndTag(() => {
                        logger.debug('List handler: item end', { selector: extraction.params.itemSelector, currentItem });
                        if (extraction.params.item.type === 'text') {
                            items.push(currentText.trim());
                        } else if (Object.keys(currentItem).length > 0) {
                            items.push(currentItem);
                        }
                        currentItem = null;
                        currentText = '';
                    });
                },
                text(text) {
                    if (extraction.params.item.type === 'text') {
                        currentText += text.text;
                    }
                },
                properties: extraction.params.item.params?.properties?.map((prop) => ({
                    selector: prop.selector,
                    handler: createHandler(
                        context,
                        prop,
                        (value) => {
                            logger.debug('List handler: item property', {
                                selector: prop.selector,
                                variable: prop.params?.variable,
                                value,
                            });
                            if (currentItem && prop.params?.variable) {
                                const propValue = typeof value === 'object' ? Object.values(value)[0] : value;
                                currentItem[prop.params.variable] = propValue;
                            }
                        },
                        customFormatters,
                    ),
                })),
            },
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
                        currentRow[column.variable] = value;
                    }
                },
                customFormatters,
            ),
        })),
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
        default:
            throw new Error(`Unknown extraction type: ${extraction.type}`);
    }
}

function registerHandlers(rewriter, extraction, handler) {
    logger.debug('Registering handlers', { type: extraction.type, selector: extraction.selector });
    rewriter.on(extraction.selector, handler);

    // Handle nested selectors for complex types
    if (extraction.type === EXTRACTION_TYPES.OBJECT && handler.properties) {
        logger.debug('Registering object property handlers', {
            selector: extraction.selector,
            properties: handler.properties.map((p) => p.selector),
        });
        handler.properties.forEach((prop) => {
            // For object properties, prefix the selector with the parent selector for direct children
            const fullSelector = `${extraction.selector} ${prop.selector}`;
            logger.debug('Registering object property handler', {
                parentSelector: extraction.selector,
                propertySelector: prop.selector,
                fullSelector,
            });
            // Recursively register handlers for nested objects
            if (prop.handler.properties) {
                prop.handler.properties.forEach((nestedProp) => {
                    const nestedSelector = `${prop.selector} ${nestedProp.selector}`;
                    rewriter.on(nestedSelector, nestedProp.handler);
                });
            }
            rewriter.on(fullSelector, prop.handler);
        });
    }
    if (extraction.type === EXTRACTION_TYPES.LIST && handler.itemHandler) {
        logger.debug('Registering list item handler', {
            selector: extraction.selector,
            itemSelector: handler.itemHandler.selector,
        });
        rewriter.on(handler.itemHandler.selector, handler.itemHandler.handler);
        // Register property handlers for list items if they exist
        if (handler.itemHandler.handler.properties) {
            logger.debug('Registering list item property handlers', {
                selector: handler.itemHandler.selector,
                properties: handler.itemHandler.handler.properties.map((p) => p.selector),
            });
            handler.itemHandler.handler.properties.forEach((prop) => {
                // For list item properties, prefix the selector with the item selector for direct children
                const fullSelector = `${handler.itemHandler.selector} ${prop.selector}`;
                // Recursively register handlers for nested objects in list items
                if (prop.handler.properties) {
                    prop.handler.properties.forEach((nestedProp) => {
                        const nestedSelector = `${fullSelector} ${nestedProp.selector}`;
                        rewriter.on(nestedSelector, nestedProp.handler);
                    });
                }
                rewriter.on(fullSelector, prop.handler);
            });
        }
    }
    if (extraction.type === EXTRACTION_TYPES.TABLE) {
        if (handler.headerHandler) {
            logger.debug('Registering table header handlers', {
                selector: extraction.selector,
                headers: handler.headerHandler.map((h) => h.selector),
            });
            handler.headerHandler.forEach((header) => {
                rewriter.on(header.selector, header.handler);
            });
        }
        if (handler.rowHandler) {
            logger.debug('Registering table row handler', {
                selector: extraction.selector,
                rowSelector: handler.rowHandler.selector,
            });
            rewriter.on(handler.rowHandler.selector, handler.rowHandler.handler);
        }
        if (handler.columnHandlers) {
            logger.debug('Registering table column handlers', {
                selector: extraction.selector,
                columns: handler.columnHandlers.map((c) => c.selector),
            });
            handler.columnHandlers.forEach((column) => {
                rewriter.on(column.selector, column.handler);
            });
        }
    }
}

export async function createHTMLRewriter(context, config, callback, customFormatters = {}) {
    logger = getLogger('DeclarativeHTMLRewriter');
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
        async transform(response) {
            let start = performance.now();
            logger.debug('Starting HTML transformation', { start });
            const transformedResponse = rewriter.transform(response);
            await tryConsume(transformedResponse.body);
            let end = performance.now();
            logger.debug('Finished HTML transformation', { start, end, timeTaken: end - start });
            callback(results);
            return transformedResponse;
        },
    };
}
