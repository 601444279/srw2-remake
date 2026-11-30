#!/bin/sh
# 把封面模板渲染成 1920×1080 PNG。
#   video/cover/render.sh out.png 'ep=02&sub=还原战斗公式&robots=126,029,114'
# 字体走 Google Fonts，默认用本机 v2rayN 代理；PROXY= 可以关掉。
set -e
OUT=${1:-cover.png}
QUERY=${2:-}
DIR=$(cd "$(dirname "$0")" && pwd)
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
PROXY=${PROXY-socks5://127.0.0.1:10808}
W=1920; case "$QUERY" in *size=43*) W=1440;; esac
TMP=$(mktemp -d)
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --allow-file-access-from-files --user-data-dir="$TMP" \
  ${PROXY:+--proxy-server=$PROXY} \
  --window-size=$W,1080 --virtual-time-budget=8000 \
  --screenshot="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")" \
  "file://$DIR/cover.html?$QUERY" 2>/dev/null
rm -rf "$TMP"
echo "$OUT"
