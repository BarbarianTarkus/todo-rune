#!/usr/bin/env sh
# Install the Todo plugin for OpenCode (Rune) from the latest GitHub release.
# Usage: curl -fsSL https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.sh | sh
set -eu

REPO="BarbarianTarkus/todo-rune"
ID="todo-rune"

case "$(uname -s)" in
    Darwin) base="$HOME/Library/Application Support" ;;
    Linux) base="${XDG_DATA_HOME:-$HOME/.local/share}" ;;
    MINGW*|MSYS*|CYGWIN*) base="${APPDATA:-$HOME/AppData/Roaming}" ;;
    *)
        echo "Unsupported OS: $(uname -s). Set RUNE_PLUGINS_DIR to the Rune plugins folder." >&2
        exit 1
        ;;
esac

# Channel: dev lives in rune-opencode, stable and beta in their own folders.
if [ -z "${RUNE_CHANNEL:-}" ]; then
    if [ -d "$base/rune-opencode" ]; then
        RUNE_CHANNEL=dev
    elif [ -d "$base/rune-opencode.stable" ]; then
        RUNE_CHANNEL=stable
    elif [ -d "$base/rune-opencode.beta" ]; then
        RUNE_CHANNEL=beta
    else
        RUNE_CHANNEL=dev
    fi
fi
case "$RUNE_CHANNEL" in
    dev) root="$base/rune-opencode" ;;
    stable|beta) root="$base/rune-opencode.$RUNE_CHANNEL" ;;
    *)
        echo "Unknown RUNE_CHANNEL '$RUNE_CHANNEL' (use dev, stable or beta)." >&2
        exit 1
        ;;
esac

plugins="${RUNE_PLUGINS_DIR:-$root/plugins}"
archive="${TODO_RUNE_ARCHIVE:-https://github.com/$REPO/releases/latest/download/todo-rune.tar.gz}"

tmp="$(mktemp -d 2>/dev/null || mktemp -d -t todo-rune)"
trap 'rm -rf "$tmp"' EXIT INT TERM

if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$archive" -o "$tmp/plugin.tar.gz"
elif command -v wget >/dev/null 2>&1; then
    wget -qO "$tmp/plugin.tar.gz" "$archive"
else
    echo "Need curl or wget to download the release." >&2
    exit 1
fi

tar -xzf "$tmp/plugin.tar.gz" -C "$tmp"
if [ ! -f "$tmp/$ID/plugin.toml" ]; then
    echo "The archive does not contain $ID/plugin.toml." >&2
    exit 1
fi

mkdir -p "$plugins"
rm -rf "$plugins/$ID"
mv "$tmp/$ID" "$plugins/$ID"

echo "Installed $ID into $plugins/$ID"
echo "Open OpenCode (Rune) and accept the trust prompt (or Settings > Extensions > Plugins > Reload)."
