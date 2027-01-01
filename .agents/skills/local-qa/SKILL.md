---
name: local-qa
description: Run local format, lint, typecheck, and test checks for the repository. Use whenever any file has been updated.
disable-model-invocation: false
---

# Local QA (format, lint, typecheck, and test)

Run `scripts/qa.sh` relative to this skill's directory, not the shell's current working directory. The script changes to the repository root itself.

## Procedure

- Execute `scripts/qa.sh` from the skill directory when this skill is triggered; it formats and fixes files in place, so check `git status` afterward.
- Capture and summarize the key output, including success or failure, major warnings, and any files modified.
- If the script fails because a tool is missing, install the missing tool and rerun `scripts/qa.sh` once. Use `corepack pnpm install` for project dependencies, install `uv` with a system package manager or its official installer for tools invoked through `uvx`, and install `actionlint` with `go install github.com/rhysd/actionlint/cmd/actionlint@v1.7.12` (Go must be available).
- If installation fails, requires unavailable privileges, or a scanner cannot reach its database, report what was attempted and the exact failure.
- If a check fails for another reason, fix the root cause and rerun QA. Do not bypass or weaken checks.
- If QA cannot complete, report blockers exactly as emitted.
