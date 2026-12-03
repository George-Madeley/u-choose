#!/usr/bin/env node
/**
 * bump_pins.ts
 *
 * Usage (from the repo root):
 *   node .claude/skills/update-plugins/scripts/bump_pins.ts [--dry-run] [plugin ...]
 *
 * Moves the pinned plugins in the repo's marketplace
 * (.claude/marketplace/.claude-plugin/marketplace.json) to the latest commit of
 * their `ref` by rewriting `sha`. With plugin names, only those are checked.
 * With --dry-run, nothing is written.
 *
 * Prints one tab-separated line per plugin:
 *   <name> <status: current|updated|outdated> <old sha> <new sha> <repo url> <path>
 *
 * Exit codes: 0 success, 2 unknown plugin name.
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

interface GitSource {
  source: "git-subdir" | "url" | "github";
  url?: string;
  repo?: string;
  path?: string;
  ref?: string;
  sha?: string;
}

interface Marketplace {
  plugins: { name: string; source: string | GitSource }[];
}

const file = fileURLToPath(
  new URL(
    "../../../marketplace/.claude-plugin/marketplace.json",
    import.meta.url
  )
);
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const names = args.filter((arg) => arg !== "--dry-run");

const marketplace = JSON.parse(readFileSync(file, "utf8")) as Marketplace;

const unknown = names.filter(
  (name) => !marketplace.plugins.some((plugin) => plugin.name === name)
);
if (unknown.length > 0) {
  console.error(`Not in the u-choose marketplace: ${unknown.join(", ")}`);
  process.exit(2);
}

let changed = false;
for (const { name, source } of marketplace.plugins) {
  if (names.length > 0 && !names.includes(name)) continue;
  if (typeof source === "string" || !source.sha) continue;

  const url = source.url ?? `https://github.com/${source.repo}.git`;
  const ref = source.ref ?? "HEAD";
  // Arguments go straight to git, without a shell.
  const output = execFileSync("git", ["ls-remote", url, ref], {
    encoding: "utf8",
  });
  const latest = output.split(/\s/)[0];
  if (!latest) throw new Error(`${name}: ${ref} not found in ${url}`);

  let status = "current";
  if (latest !== source.sha) {
    status = dryRun ? "outdated" : "updated";
  }
  console.log(
    [name, status, source.sha, latest, url, source.path ?? ""].join("\t")
  );

  if (latest !== source.sha && !dryRun) {
    source.sha = latest;
    changed = true;
  }
}

if (changed) {
  writeFileSync(file, `${JSON.stringify(marketplace, null, 2)}\n`);
}
