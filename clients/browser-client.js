import { ErrorStoreUnavailable } from '../errors.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('BrowserClient');

function defaultRetryDelay(attempt) {
    return Math.pow(2, attempt) * 1000;
}

export async function launchBrowser(env, options = {}) {
    const { retries = 0, retryDelay = defaultRetryDelay, keepAlive } = options;

    const puppeteer = await _getPuppeteer(env);

    let lastError;
    for (let i = 0; i <= retries; i++) {
        try {
            const launchOptions = {};
            if (keepAlive !== undefined) {
                launchOptions.keep_alive = keepAlive;
            }

            const browser = await puppeteer.default.launch(env.browser, launchOptions);
            return browser;
        } catch (error) {
            lastError = error;
            logger.warn('launchBrowser', `Browser launch attempt ${i + 1} of ${retries + 1} failed`, {
                error: error.message,
                stack: error.stack,
            });
            if (i < retries) {
                const delay = typeof retryDelay === 'function' ? retryDelay(i) : retryDelay;
                await new Promise((resolve) => setTimeout(resolve, delay));
            }
        }
    }

    throw ErrorStoreUnavailable.extend({
        description: `Failed to launch browser after ${retries + 1} attempts: ${lastError?.message || 'Unknown error'}`,
    });
}

export async function createPage(browser, options = {}) {
    const { defaultTimeout } = options;

    const page = await browser.newPage();

    if (defaultTimeout !== undefined) {
        page.setDefaultTimeout(defaultTimeout);
    }

    return page;
}

export async function closeBrowser(browser, options = {}) {
    const { throwOnError = false } = options;

    if (!browser) {
        return;
    }

    try {
        await browser.close();
    } catch (closeError) {
        logger.warn('closeBrowser', 'Error closing browser', {
            error: closeError.message,
        });
        if (throwOnError) {
            throw closeError;
        }
    }
}

export async function createBrowserAndPage(env, options = {}, callback) {
    const { launchOptions = {}, pageOptions = {}, closeOptions = {} } = options;

    let browser;
    try {
        browser = await launchBrowser(env, launchOptions);
        const page = await createPage(browser, pageOptions);
        return await callback(page, browser);
    } finally {
        await closeBrowser(browser, closeOptions);
    }
}

async function _getPuppeteer(env) {
    if (!env?.browser) {
        const error = ErrorStoreUnavailable.extend({
            description: `Browser binding is not available. This feature requires Cloudflare Workers with browser binding enabled.
Ensure you're using --remote flag or deployed to a Cloudflare environment with browser binding enabled.`,
        });
        logger.error('_getPuppeteer', 'Browser binding not available', {
            error: error.description,
            availableBindings: Object.keys(env || {}).join(', ') || 'none',
        });
        throw error;
    }
    return await import('@cloudflare/puppeteer');
}

export async function getBrowserSessions(env) {
    const puppeteer = await _getPuppeteer(env);
    return await puppeteer.default.sessions();
}

export async function getBrowserLimits(env) {
    const puppeteer = await _getPuppeteer(env);
    return await puppeteer.default.limits();
}

export async function getBrowserHistory(env) {
    const puppeteer = await _getPuppeteer(env);
    return await puppeteer.default.history();
}
