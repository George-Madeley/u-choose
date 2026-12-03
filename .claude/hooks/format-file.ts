// PostToolUse hook: formats the edited file and reports what ESLint cannot fix.
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

interface HookInput {
  tool_input?: { file_path?: string };
}

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { tool_input: input } = JSON.parse(readFileSync(0, "utf8")) as HookInput;
const file = input?.file_path && resolve(root, input.file_path);
if (!file || !existsSync(file)) process.exit(0);

const path = relative(root, file);
if (path.startsWith("..") || isAbsolute(path)) process.exit(0);

const run = (command: string, args: string[]) =>
  spawnSync(command, args, { cwd: root, encoding: "utf8" });

const errors: string[] = [];
const check = (name: string, result: SpawnSyncReturns<string>) => {
  // A tool that is not installed is not a problem with the file.
  if (result.error || result.status === 0) return;
  errors.push(`${name}:\n${result.stdout}${result.stderr}`);
};

const bin = (name: string) => join(root, "node_modules", ".bin", name);

if (/\.rs$/.test(file))
  check("rustfmt", run("rustfmt", ["--edition", "2021", file]));

// ESLint goes first, so that Prettier formats its fixes.
if (/\.[cm]?[jt]sx?$/.test(file) && existsSync(bin("eslint")))
  check(
    "eslint",
    run(bin("eslint"), ["--fix", "--quiet", "--no-warn-ignored", file])
  );

if (existsSync(bin("prettier")))
  check(
    "prettier",
    run(bin("prettier"), [
      "--write",
      "--ignore-unknown",
      "--log-level=warn",
      file,
    ])
  );

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(2);
}
