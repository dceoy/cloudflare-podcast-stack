#!/usr/bin/env bash

set -euox pipefail
cd "$(git rev-parse --show-toplevel)"

COOLDOWN_DAYS=1
export UV_EXCLUDE_NEWER="${COOLDOWN_DAYS} days"
export NPM_CONFIG_MIN_RELEASE_AGE="${COOLDOWN_DAYS}"
export PNPM_CONFIG_MINIMUM_RELEASE_AGE=$((COOLDOWN_DAYS * 24 * 60))

pnpm format
pnpm lint:fix
pnpm typecheck
pnpm test

# GitHub Actions
uvx zizmor --fix=safe .github/workflows
workflow_files=(.github/workflows/*.yml)
actionlint "${workflow_files[@]}"
uvx yamllint -d '{"extends": "relaxed", "rules": {"line-length": "disable"}}' "${workflow_files[@]}"
