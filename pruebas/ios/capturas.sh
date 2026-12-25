#!/bin/sh
# Sube /tmp/ios a la rama «capturas-prueba»: con «nueva», sustituye lo que hubiera; con otro nombre, lo añade en su carpeta.
set -e
git config --global user.name "github-actions[bot]"; git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"
url="https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY"
if [ "$1" = nueva ]; then git init -q /tmp/subir; else git clone -q --depth 1 -b capturas-prueba "$url" /tmp/subir; mkdir -p "/tmp/subir/$1"; fi
[ "$1" = nueva ] && destino=/tmp/subir || destino="/tmp/subir/$1"
cp /tmp/ios/* "$destino/" && cd /tmp/subir && git add -A && git commit -qm "Capturas de la prueba en iPhone"
[ "$1" = nueva ] && git push -q --force "$url" HEAD:refs/heads/capturas-prueba || { git pull -q --rebase "$url" capturas-prueba; git push -q "$url" HEAD:refs/heads/capturas-prueba; }
