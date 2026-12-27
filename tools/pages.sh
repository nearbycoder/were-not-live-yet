#!/bin/sh
# Publish a reviewed clean revision of this project. No checkout switch,
# orphan working tree or force push. Pages must be enabled separately.
set -eu
cd "$(dirname "$0")/.."
root=$(pwd)
case "$(git remote get-url --push origin)" in
  https://github.com/nearbycoder/were-not-live-yet|https://github.com/nearbycoder/were-not-live-yet.git|git@github.com:nearbycoder/were-not-live-yet.git) ;;
  *) echo 'Unexpected push destination.' >&2; exit 1 ;;
esac
source_revision=$(git rev-parse HEAD)
published=$(git ls-remote origin refs/heads/main | cut -f1)
[ "$source_revision" = "$published" ] || { echo 'Push main before publishing the site.' >&2; exit 1; }
npm run bundle
npm test
[ -z "$(git status --porcelain)" ] || { echo 'Review and commit local changes before publishing.' >&2; exit 1; }
for file in play/studio.wasm media/trailer.mp4 media/trailer-720.mp4 media/trailer.en.vtt; do
  [ -s "dist/$file" ] || { echo "Missing $file" >&2; exit 1; }
done
[ -f dist/.nojekyll ] || exit 1
temp=$(mktemp -d)
trap 'rm -f "$temp/index" "$temp/index.lock"; rmdir "$temp"' EXIT
tree=$(
  cd dist
  export GIT_DIR="$root/.git" GIT_WORK_TREE="$root/dist" GIT_INDEX_FILE="$temp/index"
  git read-tree --empty
  git add -A -f -- .
  git write-tree
)
previous=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
set --
if [ -n "$previous" ]; then
  git fetch --quiet origin refs/heads/gh-pages
  if [ "$tree" = "$(git rev-parse "$previous^{tree}")" ]; then
    echo 'Identical build already published.'
    exit 0
  fi
  set -- -p "$previous"
fi
release=$(git commit-tree "$tree" "$@" -m "Publish Channel 18 from $source_revision")
git push origin "$release:refs/heads/gh-pages"
printf 'Published %s from %s\n' "$release" "$source_revision"
