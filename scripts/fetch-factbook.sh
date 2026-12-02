#!/bin/sh
# Fetches the CC0 factbook.json mirror of the final CIA World Factbook at a pinned commit.
set -e
COMMIT=144d6977b2b01ac1cbd220de754c0a005616760b
DIR="$(dirname "$0")/../vendor/factbook.json"
if [ ! -d "$DIR/.git" ]; then
  git clone --depth 1 https://github.com/factbook/factbook.json "$DIR"
fi
git -C "$DIR" fetch --depth 1 origin "$COMMIT" && git -C "$DIR" checkout -q "$COMMIT"
echo "factbook.json ready at $DIR ($COMMIT)"
