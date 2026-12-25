#!/bin/sh
# Deja la web servida en http://localhost:8080 con los últimos datos.
set -e
mkdir -p /tmp/ios
npm run -s datos && npm run -s recalcular
for f in web/index.html web/sw.js web/js/*.js; do sed 's/?v=dev/?v=prueba/g' "$f" > /tmp/f && cat /tmp/f > "$f"; done
PUERTO=8080 nohup node scripts/ver.mjs > /tmp/ver.log 2>&1 &
sleep 2
