#!/bin/sh
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root/sim"
cache=${XDG_CACHE_HOME:-$HOME/.cache}/were-not-live-yet/v0.0.24/$(printf "%s" "$root" | cksum | cut -d" " -f1)
mkdir -p "$cache"
cache=$(cd "$cache" && pwd -P)
export BLOOD_DB="$cache/store"
export BLOOD_PKG_CACHE="$cache/packages"
export BLOOD_OFFLINE=1
export BLOOD_TOOLCHAIN_AUTO=0
compiler=${BLOOD_BIN:-"$HOME/.blood/toolchains/v0.0.24/blood"}
[ -x "$compiler" ] || compiler=blood
case "$("$compiler" --version)" in
  'blood 0.0.24'|'blood 0.0.24 '*) ;;
  *) printf '%s\n' 'Blood 0.0.24 is required. Set BLOOD_BIN to the pinned executable.' >&2; exit 1 ;;
esac
if [ -x /opt/homebrew/opt/llvm@22/bin/clang ]; then
  export BLOOD_CC=${BLOOD_CC:-/opt/homebrew/opt/llvm@22/bin/clang}
  export BLOOD_WASM_LD=${BLOOD_WASM_LD:-/opt/homebrew/opt/lld@22/bin/wasm-ld}
fi
mkdir -p "$BLOOD_DB"
if [ "$#" -eq 0 ]; then
  exec "$compiler" build studio --release --target wasm32-unknown-unknown --emit cdylib -o "$root/public/play/studio.wasm"
fi
exec "$compiler" "$@"
