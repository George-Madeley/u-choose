> **Status:** implemented on 2026-11-25. Steps 2 and 4 (global skills, `setup.sh`, user-scope plugins) are superseded by [devcontainer-claude-code.md](devcontainer-claude-code.md): all skills and plugins are now project-scoped in the repo. Hooks are now TypeScript.

# Claude Code tooling setup for u-choose

## Context

You asked for skills, hooks, MCP servers, subagents and plugins. A review found that `gen-commit` and `gen-pr` already exist, the three linked MCP servers are not MCP servers, and several plugins overlap or don't suit the repo yet. This plan installs the useful subset, reproducibly: project config is committed, and global config is restored by a script because `~/.claude` is a Docker volume.

**Decisions made:** tooling only; `gen-*` skills global only; no overrides; no Ponytail or Caveman.

**Out of scope**

- HeroUI and React Router v8 migrations (separate plans). Order there: HeroUI, remove Toolpad, then v8, because Toolpad 0.16 requires `react-router@^7`. The HeroUI skill/MCP arrives with that migration, so it doesn't steer current MUI work.
- Not installing: OmniRoute, Superpowers, Graphify, UI UX Pro Max, Ponytail, Caveman, TanStack Query MCP (removed upstream).
- Deferred: Rust LSP (once Rust code is real), Marketing Skills (Phase 7), Firebase rules reviewer subagent (when real rules are written). So no subagents now.

## Step 1: Evaluate with Claude Code Setup

Install `claude-code-setup@claude-plugins-official` at local scope, run its analysis, then uninstall. Report any suggestion that differs from this plan **and wait for your decision** before continuing.

## Step 2: Global skills and setup script

- `git mv` `.claude/skills/gen-commit` and `gen-pr` to `.devcontainer/claude/skills/`, contents unchanged. This is the source of truth.
- New `.devcontainer/claude/setup.sh` (idempotent, `set -eu`):
  - copies those two folders to `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/`, replacing only those two
  - adds the marketplaces and installs the plugins in Step 4
  - never touches credentials or other settings
- `.devcontainer/devcontainer.json`: add `"postCreateCommand": "bash .devcontainer/claude/setup.sh"`.

## Step 3: Project MCP servers (`.mcp.json`, new)

| Server       | Configuration                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `playwright` | Preinstalled `/usr/local/bin/playwright-mcp` (0.0.86), `--headless --isolated --browser chromium`. Add `--no-sandbox` only if Chromium fails to start without it            |
| `firebase`   | Pinned `node_modules/.bin/firebase mcp` (14.27.0), limited to the database and auth features; check the exact flag with `--help`                                            |
| `context7`   | HTTP, `https://mcp.context7.com/mcp`, no API key. Covers React Router, TanStack Query, React Hook Form. Queries leave the machine, so never include secrets or private code |

No Firebase login is performed. Live-project access stays your choice, with approval prompts on.

Add `/*.json`-style entries for any new top-level file to `.taurignore` only if needed: `.mcp.json` is already covered by `/.*`.

## Step 4: Plugins

| Plugin                                                                                    | Scope                                                    |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `typescript-lsp`, `frontend-design`, `mattpocock-skills` (all `@claude-plugins-official`) | Project, via `enabledPlugins` in `.claude/settings.json` |
| `humanizer@humanizer` (marketplace `blader/humanizer`)                                    | User (global), via `setup.sh`                            |

Before each install, read the plugin's manifest and hooks; stop and report anything unexpected. Afterwards you can run `/setup-matt-pocock-skills` yourself: it asks for issue-tracker and docs choices. Point docs at `.claude/docs`.

## Step 5: Vendored project skills

Copy to `.claude/skills/`, each with its licence (where one is provided) and a `SOURCE.md` giving the URL and commit:

- `vercel-react-best-practices`: the whole folder with all 70 rules, from `vercel-labs/agent-skills` at `5a37a63`
- `react-router-framework-mode`: from `remix-run/agent-skills` at `33578aa`; confirm it suits the installed v7.10

Read both before copying. Then exclude vendored files from checks:

- `.prettierignore`: the two folders
- `eslint.config.ts`: add `.claude/skills/**` to `globalIgnores`

## Step 6: Hooks and settings (`.claude/settings.json`, new)

- **PreToolUse** on `Edit|Write`: `.claude/hooks/guard-files.mjs` blocks `.env*`, `yarn.lock`, `Cargo.lock`, `gen/schemas/`, `frontend/.react-router/`, `frontend/build/`, `target/`, `node_modules/`, `.yarn/releases/`, with a clear reason. This guards against accidents, not shell writes.
- **PostToolUse** on `Edit|Write`: `.claude/hooks/format-file.mjs` runs local Prettier on supported files, then `eslint --fix` on JS/TS inside the repo. Remaining ESLint errors go back to Claude; missing `node_modules` is a silent no-op.
- `enabledPlugins` (Step 4).
- `attribution` with empty commit and PR text, matching the no-`Co-Authored-By` rule.

Hooks are plain Node reading JSON from stdin, passing paths as arguments (no shell interpolation).

## Step 7: Documentation

Update `.claude/CLAUDE.md`, briefly:

- where tooling lives, and that global skills are edited under `.devcontainer/claude/` then re-run through `setup.sh`
- Vercel `server-*` and Next.js-only rules don't apply (SPA, `ssr: false`); SWR advice doesn't either
- use Context7 for library docs; the Playwright target is `http://localhost:1420`

Add the HeroUI then v8 decision to `.claude/docs/overview.md` as planned, leaving the current MUI description accurate until migration.

## Verification

1. Run `setup.sh` twice: second run succeeds with no duplicates. `diff -r` shows the global skills match their source.
2. Restart Claude Code. `/mcp` shows three connected servers; `/plugin` shows four plugins; both `gen-*` skills appear once.
3. Hooks: feed sample JSON to each script on stdin (blocked path, allowed path, missing file, path with spaces), then make one real edit of each kind.
4. Playwright opens the sign-in page from `yarn dev` and takes a screenshot. Context7 answers a React Router query. Firebase lists its tools without logging in.
5. TypeScript LSP returns a definition for `createSession` in `frontend/src/api/firebase/db.ts`.
6. `yarn typecheck && yarn lint && yarn knip && yarn build` all pass.
7. `claude plugin details <name>` for each plugin: report its projected token cost.
8. Devcontainer rebuild runs `postCreateCommand`. You need to do this one, as it ends the session.

Nothing is committed or pushed unless you ask. Suggested split: global skills and script; MCP, plugins and hooks; vendored skills and docs.
