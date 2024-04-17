export default {
    test: {
        mockReset: true,
        restoreMocks: true,
        clearMocks: true,
        coverage: {
            enabled: true,
            provider: 'istanbul',
            reportsDirectory: './coverage/cli/',
            include: ['data-management/local-storage-builder.js'],
            reporter: ['text', 'html', 'lcov'],
        },
    },
};
