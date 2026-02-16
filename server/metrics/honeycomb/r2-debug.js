/**
 * R2 debug trace buffer entry builders and encrypt+push.
 * Used for encrypted request/response logging to R2 (non-blocking, waitUntil).
 * @see mono-docs/5-discussions/active/2026-01-27-arch-r2-request-response-logging.md
 */

import { normalizeHeaders } from '../../../utils/debug-utils.js';
import { getLogger } from '../../../utils/log.js';
import { aesGcmEncryptObject } from '../../../crypto/encryptor.js';
import { redactTracePayload } from '../../../utils/redact-pci-pii.js';
import { readBodyWithLimit } from './span.js';

const logger = getLogger('R2Debug');

export const R2_DEBUG_DEFAULT_MAX_REQ_BODY = 50 * 1024;  // 50KB
export const R2_DEBUG_DEFAULT_MAX_RESP_BODY = 100 * 1024; // 100KB
export const R2_DEBUG_DEFAULT_MAX_ENTRIES = 50;
const R2_DEBUG_LOGS_KEY_PREFIX = 'r2-debug-logs';
const ENCRYPT_KEY_NAME = 'r2_debug_trace';
const ENCRYPT_KEY_VERSION = 'v1';
// Deployment: set env r2_debug_trace_v1 to a base64-encoded AES-256 key for trace encryption.

/**
 * Build request part of a buffer entry (timestamp, method, url, headers, body).
 * @param {Request} request - Request or clone
 * @param {string} traceId - Trace ID
 * @param {number} maxBody - Max body size
 * @returns {Promise<object>}
 */
export async function buildRequestEntry(request, traceId, maxBody = R2_DEBUG_DEFAULT_MAX_REQ_BODY) {
    const headers = normalizeHeaders(request?.headers);
    let body = '';
    if (request?.body) {
        const { body: b } = await readBodyWithLimit(request, maxBody, 'request');
        const raw = typeof b === 'string' ? b : JSON.stringify(b);
        body = trimBodyToMaxBytes(raw, maxBody);
    }
    return {
        timestamp: Date.now(),
        method: request?.method || 'GET',
        url: request?.url || '',
        headers: { ...headers, 'x-trace-id': traceId },
        body,
    };
}

/**
 * Build response part of a buffer entry.
 * @param {Response} response - Response (will be cloned for body read)
 * @param {number} maxBody - Max body size
 * @returns {Promise<object>}
 */
export async function buildResponseEntry(response, maxBody = R2_DEBUG_DEFAULT_MAX_RESP_BODY) {
    if (!response) return null;
    const headers = normalizeHeaders(response.headers);
    let body = '';
    if (response.body) {
        const { body: b } = await readBodyWithLimit(response.clone(), maxBody, 'response');
        const raw = typeof b === 'string' ? b : JSON.stringify(b);
        body = trimBodyToMaxBytes(raw, maxBody);
    }
    return {
        timestamp: Date.now(),
        status: response.status,
        headers,
        body,
    };
}

/**
 * Build the first buffer entry (incoming request only; response filled later or as separate entry).
 * @param {Request} request - Incoming request (can be clone)
 * @param {string} traceId
 * @param {number} [maxRequestBodyBytes] - Max request body size (trimmed); uses default if omitted
 * @returns {Promise<object>} Entry in debug-utils shape
 */
export async function buildIncomingRequestEntry(request, traceId, maxRequestBodyBytes = R2_DEBUG_DEFAULT_MAX_REQ_BODY) {
    const debugSessionId = request?.headers?.get?.('x-firmly-debug-id') || traceId;
    const requestData = await buildRequestEntry(request, traceId, maxRequestBodyBytes);
    return {
        request_context: { debug_session_id: debugSessionId, headers: requestData.headers },
        request: requestData,
        response: null,
    };
}

/**
 * Build the last buffer entry (final worker response only).
 * @param {Response} response - Final response
 * @param {string} traceId
 * @param {number} [maxResponseBodyBytes] - Max response body size (trimmed); uses default if omitted
 * @returns {Promise<object>}
 */
export async function buildFinalResponseEntry(response, traceId, maxResponseBodyBytes = R2_DEBUG_DEFAULT_MAX_RESP_BODY) {
    const debugSessionId = traceId;
    const responseData = await buildResponseEntry(response, maxResponseBodyBytes);
    return {
        request_context: { debug_session_id: debugSessionId },
        request: null,
        response: responseData,
    };
}

/**
 * Trim string to max byte length (UTF-8); append truncation note if trimmed.
 * @param {string} str
 * @param {number} maxBytes
 * @returns {string}
 */
function trimBodyToMaxBytes(str, maxBytes) {
    if (typeof str !== 'string' || str.length === 0) return str || '';
    const encoder = new TextEncoder();
    const bytes = encoder.encode(str);
    if (bytes.byteLength <= maxBytes) return str;
    const truncated = new TextDecoder().decode(bytes.slice(0, maxBytes));
    return truncated + `...[truncated, original size: ${bytes.byteLength} bytes]`;
}

/**
 * Build a full request/response pair entry (e.g. for external fetch).
 * Request/response bodies are trimmed to the given max sizes.
 * @param {string} method
 * @param {string} url
 * @param {object} headers - Normalized headers
 * @param {string|*} body - Request body (string or serialized)
 * @param {Response} response - Fetch response
 * @param {string} traceId
 * @param {{ maxRequestBodyBytes?: number, maxResponseBodyBytes?: number }} [limits] - Optional per-merchant limits
 * @returns {Promise<object>}
 */
export async function buildExternalCallEntry(method, url, headers, body, response, traceId, limits = {}) {
    const maxReq = limits.maxRequestBodyBytes ?? R2_DEBUG_DEFAULT_MAX_REQ_BODY;
    const maxResp = limits.maxResponseBodyBytes ?? R2_DEBUG_DEFAULT_MAX_RESP_BODY;
    const rawBody = typeof body === 'string' ? body : (body != null ? JSON.stringify(body) : '');
    const trimmedReqBody = trimBodyToMaxBytes(rawBody, maxReq);
    const requestData = {
        timestamp: Date.now(),
        method,
        url,
        headers: { ...headers, 'x-trace-id': traceId },
        body: trimmedReqBody,
    };
    const responseData = await buildResponseEntry(response, maxResp);
    const debugSessionId = traceId;
    return {
        request_context: { debug_session_id: debugSessionId, headers: requestData.headers },
        request: requestData,
        response: responseData,
    };
}

/**
 * Redact, encrypt, and put trace envelope to R2. Runs in waitUntil; must not throw to avoid failing the request.
 * @param {object} env - Worker env (must have DEBUG_LOGS_BUCKET R2 binding and FIRMLY_ENV)
 * @param {object} envelope - { traceId, env, route, merchantId, errorSummary, entries }
 */
export async function encryptAndPushToR2(env, envelope) {
    const bucket = env?.DEBUG_LOGS_BUCKET;
    if (!bucket?.put) {
        logger.warn('encryptAndPushToR2', 'DEBUG_LOGS_BUCKET not available', { hasBucket: !!bucket });
        return;
    }

    try {
        let entries = envelope.entries || [];
        if (entries.length > R2_DEBUG_DEFAULT_MAX_ENTRIES) {
            entries = entries.slice(0, R2_DEBUG_DEFAULT_MAX_ENTRIES);
        }

        const payload = {
            traceId: envelope.traceId,
            env: envelope.env || env.FIRMLY_ENV,
            route: envelope.route,
            merchantId: envelope.merchantId,
            errorSummary: envelope.errorSummary,
            entries,
        };

        const redacted = redactTracePayload(payload);
        const encrypted = await aesGcmEncryptObject(
            { env },
            redacted,
            ENCRYPT_KEY_NAME,
            ENCRYPT_KEY_VERSION,
        );

        const dateStr = new Date().toISOString().split('T')[0];
        const merchant = (envelope.merchantId || 'unknown').replace(/[^\w.-]/g, '_').slice(0, 100);
        const key = `${R2_DEBUG_LOGS_KEY_PREFIX}/env=${payload.env}/date=${dateStr}/merchant=${merchant}/trace-${envelope.traceId}.json.enc`;

        await bucket.put(key, encrypted, {
            httpMetadata: { contentType: 'text/plain' },
        });
    } catch (e) {
        logger.error('encryptAndPushToR2', 'Failed to redact/encrypt/put trace to R2', e);
    }
}
