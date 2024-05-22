import { decode } from 'html-entities';

export function htmlGetAttribute(attrName, callback) {
    return {
        element(element) {
            callback(decode(element.getAttribute(attrName)));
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
