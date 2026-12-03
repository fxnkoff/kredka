/**
 * Ambient type augmentations for WebdriverIO in Tauri E2E specs.
 *
 * Importing the service's type entry pulls in the full vendor type chain
 * (@wdio/tauri-service -> @wdio/native-types), which augments
 * WebdriverIO.Browser with the `tauri` property and types the `browser`
 * execute callbacks. Types only; no runtime effect.
 */
import '@wdio/tauri-service';
