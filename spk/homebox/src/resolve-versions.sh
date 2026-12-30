#!/bin/sh
set -u

DEFAULT_VERSION=0.2.0
REPO="XGHeaven/homebox"

fetch_latest() {
  _out=""
  if command -v curl >/dev/null 2>&1; then
    if [ -n "${GITHUB_TOKEN:-}" ]; then
      _out="$(curl -fsSL --retry 3 --retry-delay 1 --max-time 20 \
        -H "Authorization: Bearer ${GITHUB_TOKEN}" \
        "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null \
        | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
        | head -n1)"
    else
      _out="$(curl -fsSL --retry 3 --retry-delay 1 --max-time 20 \
        "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null \
        | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
        | head -n1)"
    fi
  fi
  printf '%s' "$_out"
}

VERSION="$(fetch_latest)"
VERSION="${VERSION#v}"
[ -z "$VERSION" ] && VERSION="$DEFAULT_VERSION"

if [ "${1:-}" = "--json" ]; then
  printf '{"PKG_VERSION":"%s","SPK_VERSION":"%s"}\n' "$VERSION" "$VERSION"
else
  printf 'PKG_VERSION=%s\n' "$VERSION"
  printf 'SPK_VERSION=%s\n' "$VERSION"
fi
