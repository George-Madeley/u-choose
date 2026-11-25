---
name: gen-pr
description: Generate a pull request title and Markdown body for the current branch. Use when the user asks to write, generate or draft a pull request or PR description.
argument-hint: "[base branch]"
---

# Generate a pull request

Write a title and body for merging the current branch into a base branch. Requested base: $ARGUMENTS

## 1. Gather

- **Base:** the requested base. If none was given, use the remote's default branch from `git symbolic-ref --short refs/remotes/origin/HEAD`, or ask if that is not set. Run `git fetch origin <base>` and compare with `origin/<base>`; if the fetch fails, use the local copy and say it may be out of date.
- If the current branch is the base, or has no commits ahead of it, say so and stop.
- `git log --format='%h %s%n%b' <base>..HEAD`, `git diff --stat <base>...HEAD`, then `git diff <base>...HEAD`. For large diffs, read the important files and skip lockfiles and generated files.
- Uncommitted changes are not part of the PR. Mention them if there are any.
- **Template:** look case-insensitively for `pull_request_template.md` in `.github/`, the repo root and `docs/`, and in any `PULL_REQUEST_TEMPLATE/` folder there. With several, pick the best match and say which.
- **Checks:** what CI runs on pull requests (`.github/workflows/`), plus the project's test scripts.

## 2. Run the checks

Run the checks that work locally. Never deploy, publish or release. Record the real result of each.

## 3. Write

- **Title:** Conventional Commits format if the project uses it, following its commitlint config, with no scope unless the config lists scopes.
- **Body:** fill in the template, keeping its headings and replacing its comments. Without one, use:

```markdown
## Summary

<what changed>

## Why

<the reason for it>

## Breaking changes

<what breaks and how to migrate, or "None">

## Tests

- [x] <check that ran and passed>
- [ ] <check that failed, or was not run, and why>
```

- Cover the changes, the reasons, breaking changes and the test checklist. Add any of these that the template lacks.
- Look for breaking changes in `!` headers, `BREAKING CHANGE:` footers and the diff itself.
- Tick a test only if it ran in this session and passed, or the user says they did it.
- Do not invent reasons, issue numbers or tests. Ask if the reason is unclear.

## 4. Output

Show the base branch, the title, then the body as raw Markdown in a fenced block. Use four backticks for the fence, so that code blocks inside the body survive.

Do not push, or create or edit the PR, unless the user asks. No attribution lines unless the template has one.
