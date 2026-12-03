export const config = {
    runner: 'local',
    specs: ['./e2e/specs/**/*.spec.ts'],
    maxInstances: 1,
    capabilities: [
        {
            browserName: 'tauri',
        },
    ],
    services: [
        [
            '@wdio/tauri-service',
            {
                // Debug binary: the wdio plugin is registered only in debug builds.
                appBinaryPath: './src-tauri/target/debug/kredka',
                driverProvider: 'external',
                autoInstallTauriDriver: true,
            },
        ],
    ],
    logLevel: 'warn',
    bail: 1,
    waitforTimeout: 10_000,
    connectionRetryTimeout: 90_000,
    connectionRetryCount: 3,
    framework: 'mocha',
    mochaOpts: {
        ui: 'bdd',
        timeout: 60_000,
    },
    reporters: ['spec'],
};
