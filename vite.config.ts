/// <reference types="vitest" />
import {defineConfig} from "vite";
import vue from "@vitejs/plugin-vue";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
    plugins: [vue()],

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
        port: 1420,
        strictPort: true,
        host: host || false,
        hmr: host
            ? {
                protocol: "ws",
                host,
                port: 1421,
            }
            : undefined,
        watch: {
            // 3. tell Vite to ignore watching `src-tauri`
            ignored: ["**/src-tauri/**"],
        },
    },
    envPrefix: ['VITE_', 'TAURI_ENV_'],

    // Vitest: component tests run in happy-dom; E2E specs (e2e/**) belong to
    // the WebdriverIO suite in wdio.conf.ts, not the unit runner
    test: {
        environment: 'happy-dom',
        setupFiles: ['src/test/setup.ts'],
        include: ['src/**/*.{test,spec}.?(c|m)[jt]s?(x)'],
    },
}));
