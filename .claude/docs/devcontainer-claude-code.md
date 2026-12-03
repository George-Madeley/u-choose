# Claude Code in the devcontainer

**Status:** implemented on 2026-12-03. Replaces the rejected plan to split the image into `dev` and `ai` stages and share the host's `~/.claude`.

## Where things live

| Location                                 | Holds                                                                                     |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| Image (`.devcontainer/Dockerfile`)       | Claude Code CLI, Playwright MCP + Chromium, TypeScript and its language server (pinned)   |
| Named volume `claude` → `~/.claude`      | Sign-in state, `.claude.json`, installed plugins, chat history, memory. Survives rebuilds |
| Repo `.claude/settings.json`             | Plugins and their marketplaces, MCP server approval, hooks, attribution                   |
| Repo `.mcp.json`                         | MCP servers: `playwright`, `firebase`, `context7`                                         |
| Repo `.claude/skills/`, `.claude/hooks/` | Project skills (including `gen-commit`, `gen-pr`) and hook scripts                        |
| `.devcontainer/.env` (git-ignored)       | Written by `init-env.sh`: `CLAUDE_CODE_OAUTH_TOKEN`, `BUILD_UID`, `BUILD_GID`             |
| Repo `.claude/marketplace/`              | Plugin marketplace for skills from other repos, pinned by commit                          |

The host's `~/.claude` is not mounted. `CLAUDE_CONFIG_DIR=/home/build/.claude` keeps `.claude.json` in the volume too.

## Sign-in with an OAuth token

1. On the host, run `claude setup-token` and sign in with your Claude subscription. It prints a token (`sk-ant-oat01-…`) valid for one year.
2. Make it available to VS Code on the host, as `CLAUDE_CODE_OAUTH_TOKEN`:
   - from a terminal: in fish, `set -Ux CLAUDE_CODE_OAUTH_TOKEN sk-ant-oat01-...`, then start VS Code with `code .`
   - from the desktop launcher: add `CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-...` to `~/.config/environment.d/claude.conf` and log in again
3. Rebuild or reopen the container. Check with `claude` → `/status`.

Before each build or start, `initializeCommand` runs `.devcontainer/init-env.sh` on the host. It overwrites `.devcontainer/.env` (mode 600, git-ignored by `.devcontainer/.gitignore`) with the token and your UID and GID. Docker Compose reads that file. If the variable is not set, the script keeps the token already in the file and prints a warning. To change the token, update the variable and rebuild the container.

The image seeds `~/.claude/.claude.json` with `hasCompletedOnboarding: true`, because with only a token Claude Code would otherwise show the login screen. A volume copies this seed only when it is first created. With an older volume, run `/login` once or add the key yourself. `claudeCode.disableLoginPrompt` stops the VS Code extension from asking to log in.

## Plugins and MCP servers

- Plugins are declared in `.claude/settings.json`. The first time Claude Code opens the trusted repo, it asks to add the marketplaces and install the plugins. They go into the volume, so this happens once.
- Skills from other repos (`react-router-framework-mode`, `react-best-practices`) are plugins in the repo's own marketplace, `.claude/marketplace/.claude-plugin/marketplace.json`. Each entry has a `git-subdir` source: Claude Code fetches only that repo folder at the pinned `sha` and exposes only the skills listed. No submodules, symlinks or copies. To update, run `/update-plugins` (or `/update-plugins react-router`). It shows what changed upstream, asks, moves the pins, reinstalls the plugins and leaves `marketplace.json` for you to commit. It also refreshes the external plugins. To add one, add an entry like the existing ones and enable it in `.claude/settings.json`.
- The marketplace is registered by its container path (`/workspaces/u-choose/.claude/marketplace`), because Claude Code stores directory marketplaces as absolute paths.
- `enabledMcpjsonServers` approves the three `.mcp.json` servers ahead of time.
- To add a plugin, add its marketplace to `extraKnownMarketplaces` (if new) and `name@marketplace: true` to `enabledPlugins`. To add an MCP server, add it to `.mcp.json` and `enabledMcpjsonServers`. If it needs a program, install it in the `dev` stage.

## Resetting

`docker volume rm u-choose_claude` (with the container stopped) deletes all chats and sign-in state. VS Code's "Rebuild Container" and `docker compose down` keep the volume. `down -v` deletes it.
