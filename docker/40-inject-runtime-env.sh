#!/bin/sh
set -e

# AI sends drawings to another server: off unless it is switched on. These two
# may be missing; the container does not start without the others.
export APP_AI_ENABLED="${APP_AI_ENABLED:-false}"
export APP_AI_BACKEND="${APP_AI_BACKEND:-}"

html=/usr/share/nginx/html

node /opt/runtime-env/node_modules/@import-meta-env/cli/bin/import-meta-env.js \
  -x /opt/.env.example \
  -p "$html/index.html"

# Browsers keep index.html in the service worker's cache for as long as its
# revision in sw.js is the same, and that was set at build time. Without this,
# someone who used the app before would keep the previous settings.
revision=$(md5sum "$html/index.html" | cut -d ' ' -f 1)
sed -i "s/\(url:\"index.html\",revision:\"\)[^\"]*/\1$revision/" "$html/sw.js"
