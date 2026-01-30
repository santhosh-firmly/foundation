import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeBrowser, createPage, getBrowserHistory, getBrowserLimits, getBrowserSessions, launchBrowser, createBrowserAndPage } from '../../../clients/browser-client.js';
import { ErrorStoreUnavailable } from '../../../errors.js';

vi.mock('@cloudflare/puppeteer', () => ({
    default: {
        launch: vi.fn(),
        sessions: vi.fn(),
        limits: vi.fn(),
        history: vi.fn(),
    },
}));

vi.mock('../../../utils/log.js', async (importOriginal) => ({ ...(await importOriginal()) }));

describe('browser-client', () => {
    let mockBrowser;
    let mockPage;
    let mockPuppeteer;

    beforeEach(async () => {
        vi.clearAllMocks();
        vi.useRealTimers(); // Ensure real timers are used by default

        mockPage = {
            setDefaultTimeout: vi.fn(),
        };

        mockBrowser = {
            newPage: vi.fn().mockResolvedValue(mockPage),
            close: vi.fn().mockResolvedValue(undefined),
        };

        mockPuppeteer = await import('@cloudflare/puppeteer');
        mockPuppeteer.default.launch = vi.fn().mockResolvedValue(mockBrowser);
        mockPuppeteer.default.sessions = vi.fn().mockResolvedValue([
            {
                connectionId: 'conn-123',
                sessionId: 'session-123',
                startTime: 1234567890,
            },
        ]);
        mockPuppeteer.default.limits = vi.fn().mockResolvedValue({
            activeSessions: [{ id: 'session-123' }],
            allowedBrowserAcquisitions: 1,
            maxConcurrentSessions: 2,
            timeUntilNextAllowedBrowserAcquisition: 0,
        });
        mockPuppeteer.default.history = vi.fn().mockResolvedValue([
            {
                sessionId: 'session-123',
                startTime: 1234567890,
                endTime: 1234567900,
                closeReason: 1,
                closeReasonText: 'NormalClosure',
            },
        ]);
    });

    afterEach(() => {
        vi.useRealTimers(); // Always restore real timers after each test
    });

    describe('launchBrowser', () => {
        it('should launch browser successfully with default options', async () => {
            const env = { browser: { binding: 'browser' } };
            const browser = await launchBrowser(env);

            expect(mockPuppeteer.default.launch).toHaveBeenCalledTimes(1);
            expect(mockPuppeteer.default.launch).toHaveBeenCalledWith(env.browser, {});
            expect(browser).toBe(mockBrowser);
        });

        it('should launch browser with keepAlive option', async () => {
            const env = { browser: { binding: 'browser' } };
            const browser = await launchBrowser(env, { keepAlive: 600000 });

            expect(mockPuppeteer.default.launch).toHaveBeenCalledWith(env.browser, { keep_alive: 600000 });
            expect(browser).toBe(mockBrowser);
        });

        it('should not set keep_alive when keepAlive is undefined', async () => {
            const env = { browser: { binding: 'browser' } };
            await launchBrowser(env, { keepAlive: undefined });

            expect(mockPuppeteer.default.launch).toHaveBeenCalledWith(env.browser, {});
        });

        it('should throw ErrorStoreUnavailable when browser binding is missing', async () => {
            const env = {};

            await expect(launchBrowser(env)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            expect(mockPuppeteer.default.launch).not.toHaveBeenCalled();
        });

        it('should throw ErrorStoreUnavailable when env is null or undefined', async () => {
            await expect(launchBrowser(null)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(launchBrowser(undefined)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            expect(mockPuppeteer.default.launch).not.toHaveBeenCalled();
        });

        it('should include available bindings in error message when browser binding missing', async () => {
            const env = { kv: {}, d1: {} };

            try {
                await launchBrowser(env);
                expect.fail('Should have thrown');
            } catch (error) {
                expect(error.description).toContain('Browser binding is not available');
                expect(error.description).toContain('Cloudflare Workers with browser binding enabled');
            }
        });

        it('should show "none" when no bindings available', async () => {
            const env = {};

            try {
                await launchBrowser(env);
                expect.fail('Should have thrown');
            } catch (error) {
                expect(error.description).toContain('Browser binding is not available');
                expect(error.description).toContain('Cloudflare Workers with browser binding enabled');
            }
        });

        it('should throw ErrorStoreUnavailable after all retries fail', async () => {
            const env = { browser: { binding: 'browser' } };
            const error = new Error('Launch failed');
            mockPuppeteer.default.launch.mockRejectedValue(error);

            await expect(launchBrowser(env, { retries: 2 })).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            expect(mockPuppeteer.default.launch).toHaveBeenCalledTimes(3);
        });

        it('should handle zero retries', async () => {
            const env = { browser: { binding: 'browser' } };
            mockPuppeteer.default.launch.mockRejectedValue(new Error('Failed'));

            await expect(launchBrowser(env, { retries: 0 })).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            expect(mockPuppeteer.default.launch).toHaveBeenCalledTimes(1);
        });
    });

    describe('createPage', () => {
        it('should create page without timeout', async () => {
            const page = await createPage(mockBrowser);

            expect(mockBrowser.newPage).toHaveBeenCalledTimes(1);
            expect(page).toBe(mockPage);
            expect(mockPage.setDefaultTimeout).not.toHaveBeenCalled();
        });

        it('should create page with default timeout', async () => {
            const page = await createPage(mockBrowser, { defaultTimeout: 30000 });

            expect(mockBrowser.newPage).toHaveBeenCalledTimes(1);
            expect(page).toBe(mockPage);
            expect(mockPage.setDefaultTimeout).toHaveBeenCalledWith(30000);
        });

        it('should handle defaultTimeout as 0', async () => {
            await createPage(mockBrowser, { defaultTimeout: 0 });

            expect(mockPage.setDefaultTimeout).toHaveBeenCalledWith(0);
        });

        it('should propagate browser.newPage() errors', async () => {
            const error = new Error('Failed to create page');
            mockBrowser.newPage.mockRejectedValue(error);

            await expect(createPage(mockBrowser)).rejects.toThrow(error);
        });
    });

    describe('closeBrowser', () => {
        it('should close browser successfully', async () => {
            await closeBrowser(mockBrowser);

            expect(mockBrowser.close).toHaveBeenCalledTimes(1);
        });

        it('should handle close errors gracefully by default', async () => {
            const error = new Error('Close failed');
            mockBrowser.close.mockRejectedValue(error);

            await expect(closeBrowser(mockBrowser)).resolves.not.toThrow();
            expect(mockBrowser.close).toHaveBeenCalled();
        });

        it('should throw on close error when throwOnError is true', async () => {
            const error = new Error('Close failed');
            mockBrowser.close.mockRejectedValue(error);

            await expect(closeBrowser(mockBrowser, { throwOnError: true })).rejects.toThrow(error);
        });

        it('should handle null or undefined browser gracefully', async () => {
            await expect(closeBrowser(null)).resolves.not.toThrow();
            await expect(closeBrowser(undefined)).resolves.not.toThrow();
            expect(mockBrowser.close).not.toHaveBeenCalled();
        });
    });

    describe('createBrowserAndPage', () => {
        it('should launch browser, execute callback, and close browser', async () => {
            const env = { browser: { binding: 'browser' } };
            const callback = vi.fn().mockResolvedValue('result');

            const result = await createBrowserAndPage(env, {}, callback);

            expect(mockPuppeteer.default.launch).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledWith(mockPage, mockBrowser);
            expect(mockBrowser.close).toHaveBeenCalledTimes(1);
            expect(result).toBe('result');
        });

        it('should close browser even if callback throws', async () => {
            const env = { browser: { binding: 'browser' } };
            const error = new Error('Callback failed');
            const callback = vi.fn().mockRejectedValue(error);

            await expect(createBrowserAndPage(env, {}, callback)).rejects.toThrow(error);
            expect(mockBrowser.close).toHaveBeenCalledTimes(1);
        });

        it('should pass launchOptions, pageOptions, and closeOptions correctly', async () => {
            const env = { browser: { binding: 'browser' } };
            const callback = vi.fn().mockResolvedValue('result');

            await createBrowserAndPage(
                env,
                {
                    launchOptions: { retries: 5, keepAlive: 300000 },
                    pageOptions: { defaultTimeout: 45000 },
                    closeOptions: { throwOnError: false },
                },
                callback,
            );

            expect(mockPuppeteer.default.launch).toHaveBeenCalledWith(env.browser, { keep_alive: 300000 });
            expect(mockPage.setDefaultTimeout).toHaveBeenCalledWith(45000);
            expect(mockBrowser.close).toHaveBeenCalled();
        });

        it('should not close browser if launchBrowser fails', async () => {
            const env = { browser: { binding: 'browser' } };
            mockPuppeteer.default.launch.mockRejectedValue(new Error('Launch failed'));
            const callback = vi.fn();

            await expect(createBrowserAndPage(env, {}, callback)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            expect(mockBrowser.close).not.toHaveBeenCalled();
        });

        it('should close browser even if createPage fails', async () => {
            const env = { browser: { binding: 'browser' } };
            mockBrowser.newPage.mockRejectedValue(new Error('Page creation failed'));
            const callback = vi.fn();

            await expect(createBrowserAndPage(env, {}, callback)).rejects.toThrow('Page creation failed');
            expect(mockBrowser.close).toHaveBeenCalledTimes(1);
        });

        it('should handle empty options object', async () => {
            const env = { browser: { binding: 'browser' } };
            const callback = vi.fn().mockResolvedValue('result');

            const result = await createBrowserAndPage(env, {}, callback);

            expect(result).toBe('result');
            expect(mockBrowser.close).toHaveBeenCalled();
        });
    });

    describe('getBrowserSessions', () => {
        it('should return sessions list', async () => {
            const env = { browser: { binding: 'browser' } };
            const sessions = await getBrowserSessions(env);

            expect(mockPuppeteer.default.sessions).toHaveBeenCalledTimes(1);
            expect(sessions).toEqual([
                {
                    connectionId: 'conn-123',
                    sessionId: 'session-123',
                    startTime: 1234567890,
                },
            ]);
        });

        it('should throw ErrorStoreUnavailable when browser binding is missing', async () => {
            await expect(getBrowserSessions({})).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserSessions(null)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserSessions(undefined)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
        });

        it('should propagate puppeteer.sessions() errors', async () => {
            const env = { browser: { binding: 'browser' } };
            const error = new Error('Sessions API failed');
            mockPuppeteer.default.sessions.mockRejectedValue(error);

            await expect(getBrowserSessions(env)).rejects.toThrow(error);
        });
    });

    describe('getBrowserLimits', () => {
        it('should return limits object', async () => {
            const env = { browser: { binding: 'browser' } };
            const limits = await getBrowserLimits(env);

            expect(mockPuppeteer.default.limits).toHaveBeenCalledTimes(1);
            expect(limits).toEqual({
                activeSessions: [{ id: 'session-123' }],
                allowedBrowserAcquisitions: 1,
                maxConcurrentSessions: 2,
                timeUntilNextAllowedBrowserAcquisition: 0,
            });
        });

        it('should throw ErrorStoreUnavailable when browser binding is missing', async () => {
            await expect(getBrowserLimits({})).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserLimits(null)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserLimits(undefined)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
        });

        it('should propagate puppeteer.limits() errors', async () => {
            const env = { browser: { binding: 'browser' } };
            const error = new Error('Limits API failed');
            mockPuppeteer.default.limits.mockRejectedValue(error);

            await expect(getBrowserLimits(env)).rejects.toThrow(error);
        });
    });

    describe('getBrowserHistory', () => {
        it('should return history array', async () => {
            const env = { browser: { binding: 'browser' } };
            const history = await getBrowserHistory(env);

            expect(mockPuppeteer.default.history).toHaveBeenCalledTimes(1);
            expect(history).toEqual([
                {
                    sessionId: 'session-123',
                    startTime: 1234567890,
                    endTime: 1234567900,
                    closeReason: 1,
                    closeReasonText: 'NormalClosure',
                },
            ]);
        });

        it('should throw ErrorStoreUnavailable when browser binding is missing', async () => {
            await expect(getBrowserHistory({})).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserHistory(null)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
            await expect(getBrowserHistory(undefined)).rejects.toEqual(
                expect.objectContaining({
                    error: ErrorStoreUnavailable.error,
                    code: ErrorStoreUnavailable.code,
                }),
            );
        });

        it('should propagate puppeteer.history() errors', async () => {
            const env = { browser: { binding: 'browser' } };
            const error = new Error('History API failed');
            mockPuppeteer.default.history.mockRejectedValue(error);

            await expect(getBrowserHistory(env)).rejects.toThrow(error);
        });
    });
});
