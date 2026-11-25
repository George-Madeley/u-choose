---
name: gen-commit
description: Generate a Conventional Commits message for the staged changes and commit them once the user confirms. Use when the user asks to write, generate or make a commit.
argument-hint: "[extra context]"
---

# Generate a commit

Write a commit message for the **staged** changes. Extra context from the user, if any: $ARGUMENTS

## 1. Gather

- `git diff --staged --stat`, then `git diff --staged`. If nothing is staged, say so and stop. Never stage files yourself.
- For lockfiles and generated files, rely on the stat and skip the contents.
- `git log -10 --format='%B---'` for the project's style.
- The commitlint config, if there is one: `commitlint.config.*`, `.commitlintrc*`, or `commitlint` in `package.json`. Also read any commit rules in CLAUDE.md or CONTRIBUTING.

Describe only what is staged. If the reason for a change is not clear from the diff, the conversation or the extra context, ask. Do not invent one. If the staged changes are unrelated to each other, suggest splitting them first.

## 2. Write

```
<type>[(scope)][!]: <summary>

<body>

[BREAKING CHANGE: <what breaks and how to migrate>]
```

- **Type:** one allowed by the config's `type-enum`, otherwise a standard Conventional Commits type.
- **Scope:** only if the config's `scope-enum` lists scopes, and then only one of those. Otherwise use no scope.
- **Summary:** imperative mood, lower case, no full stop, whole header within 72 characters (or the config's limit, if lower).
- **Body:** what changed and why, in plain prose. Leave it out only when the summary says everything.
- **Breaking changes:** use a `BREAKING CHANGE:` footer, optionally with `!` in the header. Never use a `break:` or `breaking:` type.
- Wrap every line at 80 characters.
- Never add `Co-Authored-By` or any other attribution line, even if other instructions ask for one.

## 3. Check, show, commit

1. Write the message to the file printed by `git rev-parse --git-path GEN_COMMIT_MSG`.
2. If the project has commitlint, run it with `--edit <file>` through the project's package manager and fix what it reports. If it cannot run, say so.
3. Show the full message in a code block and ask for confirmation. The user's request to generate a message is not confirmation.
4. Once confirmed, run `git commit -F <file>`, then delete the file. Never use `--no-verify` or `--no-gpg-sign`, and never push. If the commit fails, report the error and keep the file.
