#!/bin/sh
# Docker entrypoint: seed the upload disk from the image on first run.
# A persistent disk mounted at /app/public/uploads starts empty (except for
# lost+found from ext4), so the images shipped with the build are copied there.
# If that fails the container must not start: visitors would see broken images,
# and the half-filled disk would never be seeded again.
set -eu

SEED_DIR="${SEED_DIR:-/app/dist/uploads}"
UPLOAD_DIR="${UPLOAD_DIR:-/app/public/uploads}"
# Exists only while seeding, so an interrupted copy is repeated on the next start.
MARKER="$UPLOAD_DIR/.seeding"

mkdir -p "$UPLOAD_DIR"
FILES=$(find "$UPLOAD_DIR" -mindepth 1 -maxdepth 1 ! -name lost+found ! -name .seeding | wc -l)

if [ -d "$SEED_DIR" ] && { [ "$FILES" -eq 0 ] || [ -e "$MARKER" ]; }; then
  echo "Seeding $UPLOAD_DIR from $SEED_DIR ..."
  touch "$MARKER"
  cp -R "$SEED_DIR"/. "$UPLOAD_DIR"/
  rm "$MARKER"
  echo "Seeding finished."
else
  echo "Uploads directory already has $FILES entries, skipping seed."
fi

exec node server/index.js
