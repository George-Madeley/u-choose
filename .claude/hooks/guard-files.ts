// PreToolUse hook: blocks edits to secrets, lockfiles and generated files. It
// guards against accidents only, because shell commands can still write them.
import { readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

const BLOCKED: [pattern: RegExp, reason: string][] = [
  [/(^|\/)\.env(\.[^/]*)?$/, "environment files are edited by hand"],
  [/^(yarn|Cargo)\.lock$/, "lockfiles are written by yarn and cargo"],
  [/^\.git(\/|$)/, "git internals are managed by git"],
  [/^\.yarn\/releases\//, "the Yarn release is managed by yarn"],
  [
    /^(gen\/schemas|frontend\/\.react-router|frontend\/build|target|node_modules)\//,
    "generated files are overwritten by the build",
  ],
];

interface HookInput {
  tool_input?: { file_path?: string };
}

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8")) as HookInput;

if (input?.file_path) {
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const path = relative(root, resolve(root, input.file_path))
    .split(sep)
    .join("/");
  const match = path.startsWith("../")
    ? undefined
    : BLOCKED.find(([pattern]) => pattern.test(path));

  if (match) {
    console.error(`Blocked edit to ${path}: ${match[1]}.`);
    process.exit(2);
  }
}
