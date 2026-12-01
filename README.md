# Kredka

A local-first desktop planner for kindergarten teachers: weekly schedule,
idea bank, child observations, notes and a materials library. All data
stays on your computer (SQLite database and local files). No accounts,
no cloud, no telemetry.

Built with Tauri 2, Rust (rusqlite), Vue 3 + Vite + TypeScript. The
interface is available in Polish and English.

## Status

Early development. The UI and the data format will change without notice
until version 1.0.

## Development

Requirements: Node.js (with pnpm), Rust toolchain, Linux system libraries
for Tauri (webkit2gtk 4.1 and related packages).

```sh
pnpm install
pnpm tauri dev
```

To build a release bundle: `pnpm tauri build`.

## License
MIT. See LICENSE file.
