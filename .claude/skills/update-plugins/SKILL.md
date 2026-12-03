---
name: update-plugins
description: Update the repo's Claude Code plugins, including the upstream skills pinned in the u-choose marketplace, after showing what changed upstream. Only run when the user types /update-plugins.
argument-hint: "[plugin ...]"
disable-model-invocation: true
---

# Update plugins

Update the plugins enabled in `.claude/settings.json`. Plugins to update, if the user named any: $ARGUMENTS. With none named, update all of them.

There are two kinds:

- **Pinned** (`@u-choose`): defined in `.claude/marketplace/.claude-plugin/marketplace.json`. Each has a `git-subdir` source pinned to a commit `sha`. Updating means moving that pin, which changes a file in the repo.
- **External** (any other `@marketplace`): the marketplace decides the version. Updating means refreshing the marketplace and reinstalling. No repo file changes.

Never commit. Never edit `marketplace.json` by hand: the script does it.

## 1. Check

1. Read `.claude/settings.json` (`enabledPlugins`) and the marketplace file. Sort the requested plugins into pinned and external. If a name matches neither, say so and stop.
2. For the pinned plugins, run:

   ```sh
   node .claude/skills/update-plugins/scripts/bump_pins.ts --dry-run [names...]
   ```

   Each line is `name  status  old-sha  new-sha  repo-url  path`, tab-separated. `current` means there is nothing to do.

3. For each `outdated` plugin, find out what changed in the skill it loads (the source `path` plus each entry in its `skills`):

   ```sh
   gh api repos/OWNER/REPO/compare/OLD...NEW --jq '.commits[] | "\(.sha[0:7]) \(.commit.message | split("\n")[0])"'
   gh api repos/OWNER/REPO/compare/OLD...NEW --jq '.files[].filename'
   ```

   Keep only the commits and files under that skill's folder. If none touch it, say that the bump changes nothing the plugin loads.

4. For external plugins, run `claude plugin list` and note each one's current version and scope.

## 2. Confirm

Show a short table: plugin, kind, old → new (short SHAs or versions), and a one-line summary of the upstream changes to the loaded skill. Point out anything that changes behaviour, such as new tools, hooks, scripts or network access. Then ask the user which updates to apply. Don't continue without an answer.

## 3. Apply

For the approved plugins:

1. Pinned: run the script without `--dry-run`, passing their names. Then run `claude plugin marketplace update u-choose`.
2. External: run `claude plugin marketplace update <marketplace>` for each marketplace involved.
3. For every approved plugin, run `claude plugin update <name>@<marketplace> --scope <scope>`, using the scope `claude plugin list` reported.

If a command fails, stop and show its output.

## 4. Report

List what moved, from what to what. Say that Claude Code needs restarting to load the new versions. Pinned updates change `marketplace.json`, so suggest committing that file with `/gen-commit` (a `build:` commit).

This skill does not cover the MCP servers or the programs plugins use. Those are pinned in `.devcontainer/Dockerfile` (Claude Code, Playwright MCP, the TypeScript language server) and `package.json` (`firebase-tools`).
