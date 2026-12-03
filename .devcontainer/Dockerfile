# syntax=docker/dockerfile:1
#
# Two stages, both running as the non-root `build` user:
#
#   ci   Node, Rust and the Tauri system libraries: enough to validate and build.
#   dev  Everything in `ci`, plus sudo, Java, interactive tools and Claude Code
#        with the programs its plugins and MCP servers run.
#
#   docker build --target ci  -t u-choose:ci  .devcontainer
#   docker build --target dev -t u-choose:dev .devcontainer

ARG UBUNTU_VERSION=24.04
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS node

# ------------------------------------------------------------------------------
# CI
# ------------------------------------------------------------------------------
FROM ubuntu:${UBUNTU_VERSION} AS ci

ARG RUST_VERSION=1.100.0
ARG RUSTUP_VERSION=1.29.3
# Match these to the owner of the mounted repo (1000 on most Linux desktops,
# 1001 on GitHub-hosted runners).
ARG BUILD_UID=1000
ARG BUILD_GID=1000

ENV LANG=C.UTF-8

# Tauri v2 prerequisites: https://v2.tauri.app/start/prerequisites/#linux
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        build-essential \
        ca-certificates \
        curl \
        file \
        git \
        libayatana-appindicator3-dev \
        librsvg2-dev \
        libssl-dev \
        libwebkit2gtk-4.1-dev \
        libxdo-dev \
        openssh-client \
        patchelf \
        pkg-config \
        wget \
        xdg-utils \
        xz-utils \
    && rm -rf /var/lib/apt/lists/*

# Node, npm and Yarn, taken from the official image. /usr/local/bin/yarn is a
# symlink into /opt/yarn-v*, so the target has to be copied too. This Yarn only
# hands over to the version in the repo (see yarnPath in .yarnrc.yml).
COPY --from=node /usr/local/bin/ /usr/local/bin/
COPY --from=node /opt/ /opt/
COPY --from=node /usr/local/lib/node_modules/ /usr/local/lib/node_modules/

# The Ubuntu image ships an `ubuntu` user on UID 1000; remove it to free the ID.
RUN userdel --remove ubuntu \
    && groupadd --gid "${BUILD_GID}" build \
    && useradd --uid "${BUILD_UID}" --gid build --create-home --shell /bin/bash build

USER build

ENV CARGO_HOME=/home/build/.cargo \
    RUSTUP_HOME=/home/build/.rustup \
    PATH=/home/build/.cargo/bin:$PATH

# rustup writes ~/.cargo/env, which host .bashrc files commonly source.
RUN set -eu; \
    target="$(uname -m)-unknown-linux-gnu"; \
    url="https://static.rust-lang.org/rustup/archive/${RUSTUP_VERSION}/${target}"; \
    mkdir /tmp/rustup; \
    cd /tmp/rustup; \
    curl -fsSL -o rustup-init "${url}/rustup-init"; \
    echo "$(curl -fsSL "${url}/rustup-init.sha256" | cut -d' ' -f1)  rustup-init" | sha256sum -c -; \
    chmod +x rustup-init; \
    ./rustup-init -y --no-modify-path --profile minimal \
        --default-toolchain "${RUST_VERSION}" --component clippy,rustfmt; \
    rm -rf /tmp/rustup

WORKDIR /workspaces/u-choose

# ------------------------------------------------------------------------------
# Dev
# ------------------------------------------------------------------------------
FROM ci AS dev

ARG CARGO_WATCH_VERSION=8.5.3
ARG CLAUDE_CODE_VERSION=2.1.332
ARG PLAYWRIGHT_MCP_VERSION=0.0.86
ARG TYPESCRIPT_VERSION=5.9.3
ARG TYPESCRIPT_LANGUAGE_SERVER_VERSION=6.1.0

USER root

# Java 21 runs the Firebase emulators.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        bash-completion \
        gh \
        jq \
        less \
        nano \
        openjdk-21-jre-headless \
        procps \
        ripgrep \
        screen \
        sudo \
        tmux \
        vim-tiny \
    && rm -rf /var/lib/apt/lists/*

# Using sudo
#   The container runs as `build`. To run something as root, prefix it with
#   `sudo` and enter the password:  build
#
#     $ sudo apt-get update
#     [sudo] password for build: build
#
#   The password is public, so it only guards against accidents. Anything
#   installed this way is lost on rebuild: add it to this file to keep it.
RUN echo 'build:build' | chpasswd \
    && usermod --append --groups sudo build

# Git reads the host's ~/.gitconfig (mounted at /etc/gitconfig.host) through the
# system config, leaving ~/.gitconfig writable for VS Code.
RUN git config --system include.path /etc/gitconfig.host \
    && git config --system --add safe.directory /workspaces/u-choose

# ~/.history is a bind-mounted file, which bash cannot replace by renaming. So
# append only, and never truncate.
RUN printf '%s\n' \
        '' \
        'shopt -s histappend' \
        'HISTFILE=/home/build/.history' \
        'HISTSIZE=10000' \
        'HISTFILESIZE=-1' \
        'PROMPT_COMMAND="history -a"' \
        >> /etc/bash.bashrc

# Claude Code, and the programs that the repo's plugins and MCP servers run
# (see .claude/settings.json and .mcp.json). Root owns them, so Claude Code
# cannot update itself: change the version above instead. The VS Code extension
# runs its own bundled copy of Claude Code.
#
# Playwright installs Chromium and its system libraries itself, because each
# version of the MCP server needs its own browser build.
ENV DISABLE_AUTOUPDATER=1 \
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
RUN npm install --global \
        "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" \
        "@playwright/mcp@${PLAYWRIGHT_MCP_VERSION}" \
        "typescript@${TYPESCRIPT_VERSION}" \
        "typescript-language-server@${TYPESCRIPT_LANGUAGE_SERVER_VERSION}" \
    && node "$(npm root --global)/@playwright/mcp/node_modules/playwright/cli.js" \
        install --with-deps chromium \
    && npm cache clean --force \
    && rm -rf /var/lib/apt/lists/*

# Create the named-volume mount points up front: a new volume copies the owner
# and contents of its mount point. So the Claude Code volume starts with
# onboarding marked as done, which sign-in through CLAUDE_CODE_OAUTH_TOKEN needs
# to skip the login screen.
RUN install -d -o build -g build \
        /home/build/.cache \
        /home/build/.cargo/registry \
        /home/build/.claude \
        /home/build/.vscode-server \
        /home/build/.vscode-server/extensions \
    && echo '{"hasCompletedOnboarding": true}' > /home/build/.claude/.claude.json \
    && chown build:build /home/build/.claude/.claude.json

USER build

RUN rustup component add rust-analyzer rust-src \
    && cargo install --locked --version "${CARGO_WATCH_VERSION}" cargo-watch

CMD ["sleep", "infinity"]
