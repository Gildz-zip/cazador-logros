#!/bin/sh
# Guarda web/datos en la rama «datos» como una única confirmación, que sustituye a la anterior.
# Así el repositorio no crece con cada sincronización y la rama principal solo tiene código.
set -e
cd "$(git rev-parse --show-toplevel)"
GIT_INDEX_FILE="$(mktemp -u)"; export GIT_INDEX_FILE
git --work-tree=web/datos add -A -f .
arbol=$(git write-tree)
rm -f "$GIT_INDEX_FILE"
if git fetch -q --depth 1 origin datos 2>/dev/null && [ "$(git rev-parse 'FETCH_HEAD^{tree}')" = "$arbol" ]; then echo "Datos sin cambios"; exit 0; fi
git push -q --force origin "$(git commit-tree "$arbol" -m 'Datos de Steam'):refs/heads/datos"
echo "Datos guardados en la rama «datos»"
