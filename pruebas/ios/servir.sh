#!/bin/sh
# Deja la web servida en http://localhost:8080 con los últimos datos.
set -e
mkdir -p /tmp/ios
npm run -s datos && npm run -s recalcular
for f in web/index.html web/sw.js web/js/*.js; do sed 's/?v=dev/?v=prueba/g' "$f" > /tmp/f && cat /tmp/f > "$f"; done
# Los errores de la página llegan al registro del servidor
aviso="<script>addEventListener('error',e=>fetch('error?'+encodeURIComponent((e.message||'')+' '+(e.filename||e.target.src||e.target.href||'')+' '+(e.lineno||''))),true);addEventListener('unhandledrejection',e=>fetch('error?promesa '+encodeURIComponent(e.reason&&(e.reason.stack||e.reason.message)||e.reason)))</script>"
awk -v a="$aviso" '{ print } /<meta charset/ { print a }' web/index.html > /tmp/f && cat /tmp/f > web/index.html
REGISTRO=1 PUERTO=8080 nohup node scripts/ver.mjs > /tmp/ios/servidor.txt 2>&1 &
sleep 2
