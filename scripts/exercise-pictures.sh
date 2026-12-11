#!/usr/bin/env bash
# Exercise photos: AirDrop -> ~/Downloads/impulse-photos/ -> WebP -> Cloudflare Images -> the seed.
#
#   scripts/exercise-pictures.sh            import, compress, upload, write the seed
#   scripts/exercise-pictures.sh --dry-run  import and compress, then list what would be uploaded
#   IMPORT_FROM=~/Desktop scripts/exercise-pictures.sh   take AirDropped photos from another folder
#
# Name each photo by its shot code from the shot list plus its place in the movement:
# D-042-1.jpg (start), D-042-2.jpg (end). It's uploaded as impulse/exercises/<exercise id>/<n>,
# and its address goes into the seed's `pictures`: commit the seed and the app shows it.
# Needs imgtool (github.com/tomimarkus991/image-tools) on the PATH. `imgtool ui` does the same with buttons.
set -euo pipefail

cd "$(dirname "$0")/.."
# Outside the repo; the same folder `imgtool ui` uses for impulse
DIR="${PHOTOS_DIR:-$HOME/Downloads/impulse-photos}"
HERE="$PWD/scripts/exercise-pictures"
SEED="$PWD/mobile/src/db/seed/exercises.json"

command -v imgtool >/dev/null || { echo "imgtool isn't on the PATH: see github.com/tomimarkus991/image-tools" >&2; exit 1; }

imgtool import --to "$DIR" ${IMPORT_FROM:+--from "$IMPORT_FROM"}
# compress and upload mount the current folder in Docker, so they run from inside DIR
cd "$DIR"
imgtool compress . compressed --prune
python3 "$HERE/ids.py" "$HERE/shot-codes.json" compressed
imgtool upload compressed --prefix impulse/exercises/ --ids compressed/ids.json "$@"
[[ " $* " == *" --dry-run "* ]] && exit 0
python3 "$HERE/seed.py" compressed/uploaded.json "$SEED"
