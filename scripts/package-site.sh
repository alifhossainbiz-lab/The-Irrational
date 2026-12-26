#!/usr/bin/env bash
# Rebuild the double-click bundle and package public/ as public/the-irrational.zip
set -euo pipefail
cd "$(dirname "$0")/.."

npx esbuild public/js/app.js --bundle --minify --format=iife --charset=utf8 \
  --log-level=warning --outfile=public/js/app.file.js

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
target="$work/the-irrational"
mkdir -p "$target"
for entry in index.html README.md css js data assets vendor; do
  cp -R "public/$entry" "$target/"
done
# The ZIP link only makes sense on the hosted copy.
sed -i 's/<!-- hosted-only -->.*<!-- \/hosted-only -->//' "$target/index.html"

rm -f public/the-irrational.zip
(cd "$work" && zip -rqX site.zip the-irrational)
mv "$work/site.zip" public/the-irrational.zip
unzip -tq public/the-irrational.zip
