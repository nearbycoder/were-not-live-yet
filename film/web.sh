#!/bin/sh
# Make the streaming copy from the public master. Keep its frames, sound,
# subtitle timestamps and display aspect. Only the video is re-encoded.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .work
work=$(mktemp -d .work/film-web.XXXXXXXX)
trap 'rm -rf "$work"' EXIT
master=public/media/trailer.mp4
# Ease into the regular bitrate over the slow opening dolly. This gives
# the player room to buffer even if the poster is still downloading.
opening='0,76,b=0.26/77,93,b=0.44/94,112,b=0.67'
encode() {
  pass=$1
  shift
  ffmpeg -v warning -hide_banner -nostdin -y -i "$master" -map 0:v:0 \
    -vf 'scale=1280:720:flags=lanczos+accurate_rnd' -fps_mode passthrough \
    -c:v libx264 -preset slow -threads 1 -profile:v high -level:v 3.1 -pix_fmt yuv420p \
    -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -b:v 2300k -maxrate 2440k -bufsize 410k -g 60 \
    -x264-params "ref=4:nal-hrd=vbr:vbv-init=0.72:zones=$opening" \
    -pass "$pass" -passlogfile "$work/encode" "$@"
}
encode 1 -an -sn -f null /dev/null
encode 2 -map 0:a:0 -map 0:s:0 -c:a copy -c:s copy -disposition:s:0 0 \
  -movflags +faststart "$work/trailer-720.mp4"
mv "$work/trailer-720.mp4" public/media/trailer-720.mp4
