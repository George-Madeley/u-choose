#!/usr/bin/env bash
#
# Writes .devcontainer/.env, which Docker Compose reads, from the host. VS Code
# runs this on the host before it builds or starts the container
# (`initializeCommand` in devcontainer.json).
#
#   CLAUDE_CODE_OAUTH_TOKEN  from the host environment. Make one with
#                            `claude setup-token`. If it is not set, the token
#                            already in .env is kept.
#   BUILD_UID, BUILD_GID     the host user, so files in the mounted repo keep
#                            their owner.
set -eu

env_file="$(cd "$(dirname "$0")" && pwd)/.env"
token="${CLAUDE_CODE_OAUTH_TOKEN:-}"

if [ -z "$token" ]; then
  if [ -f "$env_file" ]; then
    token="$(sed -n 's/^CLAUDE_CODE_OAUTH_TOKEN=//p' "$env_file")"
  fi
  if [ -n "$token" ]; then
    echo "init-env: CLAUDE_CODE_OAUTH_TOKEN is not set; keeping the token in $env_file" >&2
  else
    echo "init-env: CLAUDE_CODE_OAUTH_TOKEN is not set; Claude Code will ask you to log in" >&2
  fi
fi

# Readable by the owner only, and replaced in one step.
umask 077
cat > "$env_file.tmp" <<END
# Written by init-env.sh on every container start. Do not edit.
CLAUDE_CODE_OAUTH_TOKEN=$token
BUILD_UID=$(id -u)
BUILD_GID=$(id -g)
END
mv "$env_file.tmp" "$env_file"
