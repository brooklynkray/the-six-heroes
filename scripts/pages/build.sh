#!/usr/bin/env bash
# Draws the moving banners for the GitHub profile page: build.sh <out folder>
set -euo pipefail
out=$(realpath "$1"); cd "$(dirname "$0")/../.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
npx rolldown scripts/pages/banner.ts --platform node --format esm -o "$tmp/banner.mjs" >/dev/null
for m in night dawn; do (
  node "$tmp/banner.mjs" $m "$tmp/$m.rgb"
  ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1280x432 -r 15 -i "$tmp/$m.rgb" -c:v libwebp_anim -lossless 1 -compression_level 5 -loop 0 "$out/banner-$m.webp"
  ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1280x432 -r 15 -i "$tmp/$m.rgb" -vf "select=eq(n\,10)" -frames:v 1 "$out/banner-$m.png"
) & done; wait
