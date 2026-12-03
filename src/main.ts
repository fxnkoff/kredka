// WebdriverIO Tauri plugin: enables browser.tauri.execute() and IPC mocking
// in E2E tests. Auto-initializes on import, inert without the Rust plugin
// (release builds register no wdio commands).
import '@wdio/tauri-plugin'
import '@fontsource-variable/inter'
import './styles/tokens.css'
import './styles/base.css'
import './styles/primitives.css'
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
