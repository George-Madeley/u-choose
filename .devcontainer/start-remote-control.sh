#!/usr/bin/env bash
#
# Starts Claude Code Remote Control in a detached tmux session called
# `remote-control`, so sessions can be started from the Claude app on a phone
# or from claude.ai/code. VS Code runs this in the container each time it
# starts (`postStartCommand` in devcontainer.json). Running it again does
# nothing while the tmux session exists.
#
#   tmux attach -t remote-control    see it, answer first-run prompts, show
#                                    the QR code (spacebar); detach: Ctrl+B D
#   tmux kill-session -t remote-control
#                                    stop it
#
# Remote Control rejects the `claude setup-token` token, so it is removed from
# the environment here and Claude Code uses the full login in the `claude`
# volume instead. Without one, the window says so: attach, then run
# `env -u CLAUDE_CODE_OAUTH_TOKEN claude auth login`.
set -eu

session=remote-control

if tmux has-session -t "$session" 2>/dev/null; then
  echo "start-remote-control: tmux session '$session' is already running" >&2
  exit 0
fi

# When Remote Control exits, the window drops to a shell rather than closing,
# so the error stays visible and the command can be run again.
tmux new-session -d -s "$session" -c /workspaces/u-choose \
  "env -u CLAUDE_CODE_OAUTH_TOKEN claude remote-control \
     --remote-control-session-name-prefix u-choose \
     --permission-mode acceptEdits; \
   echo; echo 'Remote Control exited. To restart it, run this outside tmux:'; \
   echo '  tmux kill-session -t remote-control && bash .devcontainer/start-remote-control.sh'; \
   exec bash"

echo "start-remote-control: started in tmux session '$session'" >&2
