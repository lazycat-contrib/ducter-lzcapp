#!/bin/sh
set -eu

# Use the Bun runtime carried by the upstream Ducter binary.
export BUN_BE_BUN=1
exec /usr/local/bin/ducter /lzcapp/pkg/content/pairing/server.mjs
