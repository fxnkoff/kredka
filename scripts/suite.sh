#!/usr/bin/env bash

set -euo pipefail

pnpm typecheck
pnpm lint

cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
