import { decode } from 'html-entities';

export function htmlGetAttribute(attrName, callback) {
    return {
        element(element) {
            callback(decode(element.getAttribute(attrName)));
        },
    };
}

export function htmlGetMultipleAttribute(attrNameList, callback) {
    return {
        element(element) {
            const obj = {};
            for (const attrName of attrNameList) {
                obj[attrName] = decode(element.getAttribute(attrName));
            }
            callback(obj);
        },
    };
}

export function htmlGetContent(callback) {
    return {
        parts: [],
        element(element) {
            this.parts = [];
            element.onEndTag(() => {
                callback(decode(this.parts.join('')));
            });
        },
        text({ text }) {
            this.parts.push(text);
        },
    };
}

export function htmlGetComment(callback) {
    return {
        parts: [],
        element(element) {
            this.parts = [];
            element.onEndTag(() => {
                callback(decode(this.parts.join('')).trim());
            });
        },
        comments({ text }) {
            this.parts.push(text);
        },
    };
}

function isFormPrimitive(inputType) {
    return inputType !== 'button' && inputType !== 'submit' && inputType !== 'image' && inputType !== 'radio';
}

function isFormCheckedRadio(element, inputType) {
    return inputType === 'radio' && element.getAttribute('checked') !== null;
}

export function htmlExtractForm(rewriter, formSelector, callback) {
    let form;
    let currentSelect;
    rewriter
        .on(formSelector, {
            element(element) {
                form = {};
                element.onEndTag(() => {
                    callback(form);
                    form = null;
                });
            },
        })
        .on('input', {
            element(element) {
                if (!form) {
                    return;
                }

                const inputType = element.getAttribute('type');
                const name = element.getAttribute('name');

                if (name) {
                    if (isFormPrimitive(inputType) || isFormCheckedRadio(element, inputType)) {
                        form[name] = element.getAttribute('value') || '';
                    }
                }
            },
        })
        .on('select', {
            element(element) {
                if (!form) {
                    return;
                }

                currentSelect = element.getAttribute('name');
                element.onEndTag(() => {
                    currentSelect = null;
                });
            },
        })
        .on('option', {
            element(element) {
                if (!form || !currentSelect || element.getAttribute('selected') === null) {
                    return;
                }

                form[currentSelect] = element.getAttribute('value') || '';
            },
        });

    return rewriter;
}

export function htmlExtractOptionsFromElement(rewriter, selectElement, callback) {
    let selectObj;
    rewriter
        .on(selectElement, {
            element(element) {
                selectObj = [];
                element.onEndTag(() => {
                    callback(selectObj);
                    selectObj = null;
                });
            },
        })
        .on('option', {
            element(element) {
                const attrObj = {};
                if (!selectObj) return;
                for (const attr of element.attributes) {
                    const [key, value] = attr;
                    attrObj[key] = value;
                }
                selectObj.push(attrObj);
            },
        });
    return rewriter;
}
