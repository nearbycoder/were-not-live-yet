#!/bin/sh
# Run from the project root after capture.mjs, with FFmpeg on PATH.
set -eu
node film/mix.mjs
ffmpeg -hide_banner -v warning -nostdin -y \
  -i .work/film/picture.mp4 -i .work/film/mix.wav -i public/media/trailer.en.vtt \
  -map 0:v:0 -map 1:a:0 -map 2:s:0 -map_metadata -1 \
  -c:v libx264 -crf 24 -maxrate 6500k -bufsize 10M -preset slow -threads 5 -pix_fmt yuv420p -profile:v high -level:v 4.1 \
  -g 60 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 192k -ar 48000 -metadata:s:a:0 language=eng \
  -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:s:0 handler_name="English CC" -disposition:s:0 0 \
  -metadata title="We’re Not Live Yet | Official Gameplay Trailer" -metadata artist="nearbycoder" \
  -movflags +faststart .work/film/trailer.mp4
mv .work/film/trailer.mp4 public/media/trailer.mp4
