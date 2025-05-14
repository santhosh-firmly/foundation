// We need to disable this verification since the config has no extension in this library
// eslint-disable-next-line import/extensions, import/no-unresolved
import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
    test: {
        include: ['tests/unit-tests/**/*.test.js'],
        testTimeout: 60000,
        setupFiles: ['tests/unit-tests/setup-each.js'],
        mockReset: true,
        restoreMocks: true,
        clearMocks: true,
        poolOptions: {
            workers: {
                miniflare: {
                    compatibilityFlags: ['nodejs_compat', 'set_tostring_tag'],
                    compatibilityDate: '2024-04-03',
                },
            },
        },
        coverage: {
            enabled: true,
            reportsDirectory: './coverage/worker/',
            provider: 'istanbul',
            reporter: ['text', 'html', 'lcov'],
        },
    },
});
