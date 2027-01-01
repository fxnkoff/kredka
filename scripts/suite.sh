#!/usr/bin/env bash
set -euo pipefail

# Output goes to the terminal and to suite.log (overwritten on each run).
exec > >(tee suite.log) 2>&1

echo "Kredka commit suite - $(date -Is)"
echo

pnpm typecheck
pnpm lint
pnpm test

cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test

cd ..
pnpm test:e2e
