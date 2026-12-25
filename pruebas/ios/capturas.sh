#!/bin/sh
# Sube /tmp/ios a la rama «capturas-prueba». Con «nueva», sustituye lo que hubiera.
set -e
git config --global user.name "github-actions[bot]"; git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"
url="https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY"
if [ "$1" = nueva ]; then git init -q /tmp/subir; else git clone -q --depth 1 -b capturas-prueba "$url" /tmp/subir; fi
cp /tmp/ios/* /tmp/subir/ && cd /tmp/subir && git add -A && git commit -qm "Capturas de la prueba en iPhone" && git push -q --force "$url" HEAD:refs/heads/capturas-prueba
