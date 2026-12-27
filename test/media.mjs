// Requires FFmpeg + ffprobe. Runs offline against the exact release media.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { lines } from '../src/dialogue.js'
const ff = (bin, args) => execFileSync(bin, args, { encoding: 'utf8', maxBuffer: 3 * 1024 * 1024 })
const probe = (file) =>
  JSON.parse(ff('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]))

const root = 'public/media/'
const file = root + 'trailer.mp4'
const trailer = probe(file)
const movie = await readFile(file)
const video = trailer.streams.find((s) => s.codec_type === 'video')
const audio = trailer.streams.find((s) => s.codec_type === 'audio')
const subs = trailer.streams.find((s) => s.codec_type === 'subtitle')
assert.deepEqual(
  [video.codec_name, video.width, video.height, video.pix_fmt, video.r_frame_rate, +video.nb_frames],
  ['h264', 1920, 1080, 'yuv420p', '30/1', 1440]
)
assert.deepEqual([audio.codec_name, +audio.sample_rate, audio.channels], ['aac', 48000, 2])
assert.deepEqual([subs.codec_name, subs.tags.language], ['mov_text', 'eng'])
for (const s of [video, audio]) assert.ok(Math.abs(+s.duration - 48) < 0.04)
assert.ok(
  movie.indexOf('moov') > 0 && movie.indexOf('moov') < movie.indexOf('mdat'),
  'moov atom must precede media data'
)
const captions = await readFile(root + 'trailer.en.vtt', 'utf8')
const embedded = ff('ffmpeg', [
  '-nostdin',
  '-v',
  'error',
  '-i',
  file,
  '-map',
  '0:s:0',
  '-f',
  'webvtt',
  'pipe:1'
])
const clean = (text) =>
  text
    .replace(/WEBVTT|\[.*?\]|[0-9:.]+ --> [0-9:.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const text = clean(captions)
assert.equal(clean(embedded), text)
const cues = (vtt) =>
  Array.from(
    vtt.matchAll(/(?:00:)?00:(\d+\.\d+) --> (?:00:)?00:(\d+\.\d+)\n([\s\S]*?)(?=\n\n|$)/g),
    ([, a, b, words]) => [+a, +b, words.trim().replace(/\s+/g, ' ')]
  )
const cards = cues(captions)
assert.equal(cards.length, 13)
assert.deepEqual(cues(embedded), cards, 'MP4 and WebVTT captions must agree, including sound cues')
assert.equal(
  text,
  ['forty', 'apart', 'count', 'shot', 'ahead', 'lucky', 'gold'].map((k) => lines[k].text).join(' ')
)
let last = 0,
  fastest = 0
for (const [a, b, words] of cards) {
  assert.ok(a >= last && b > a && b <= 48)
  const cps = Array.from(words).length / (b - a)
  assert.ok(cps <= 20, 'Caption at ' + a + 's reads at ' + cps.toFixed(1) + ' characters per second')
  fastest = Math.max(fastest, cps)
  last = b
}
assert.ok(last > 47)
console.log(
  cards.length,
  'matching caption cues. Fastest reads at',
  fastest.toFixed(2),
  'characters per second.'
)
const log = spawnSync(
  'ffmpeg',
  [
    '-xerror',
    '-hide_banner',
    '-nostats',
    '-nostdin',
    '-i',
    file,
    '-vf',
    'blackdetect=d=0.32:pix_th=0.04',
    '-af',
    'ebur128=peak=true:framelog=verbose',
    '-f',
    'null',
    '-'
  ],
  { encoding: 'utf8' }
)
assert.equal(log.status, 0)
assert.doesNotMatch(log.stderr, /black_start/)
const level = +log.stderr.match(/I:\s+(-?[0-9.]+) LUFS/)[1]
const peak = +log.stderr.match(/Peak:\s+(-?[0-9.]+) dBFS/)[1]
assert.ok(level >= -19 && level <= -13 && peak < -0.85, 'master level or true peak')
console.log(
  'Trailer decoded. 1440 frames, fast start, captions match, ' + level + ' LUFS, ' + peak + ' dBTP.'
)

const files = await readdir('public/audio')
const effects = [
  'after-hours',
  'bell',
  'bone1',
  'bone2',
  'bone3',
  'bone4',
  'cascade',
  'crank',
  'dock',
  'fanfare',
  'ovation',
  'pin',
  'rocker',
  'signal',
  'snip'
]
assert.deepEqual(
  files.filter((n) => !n.startsWith('.')).sort(),
  [...Object.keys(lines), ...effects].map((n) => n + '.mp3').sort()
)
let highest = -Infinity
for (const name of files.filter((n) => n.endsWith('.mp3'))) {
  const clip = probe('public/audio/' + name)
  const k = name.slice(0, -4)
  assert.equal(clip.streams.length, 1)
  assert.equal(clip.streams[0].codec_name, 'mp3')
  assert.ok(+clip.format.duration > 0.015)
  if (lines[k]) assert.ok(Math.abs(lines[k].seconds - clip.format.duration) < 0.13, k)
  for (const tag of Object.keys(clip.format.tags || {})) assert.equal(tag, 'encoder')
  const meter = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-nostats',
      '-xerror',
      '-i',
      'public/audio/' + name,
      '-af',
      'ebur128=peak=true:framelog=verbose',
      '-f',
      'null',
      '-'
    ],
    { encoding: 'utf8' }
  )
  assert.equal(meter.status, 0, name)
  const truePeak = Number(meter.stderr.match(/Peak:\s+(-?[0-9.]+) dBFS/)?.[1])
  assert.ok(truePeak <= -1, name + ' has a decoded true peak of ' + truePeak + ' dBTP')
  highest = Math.max(highest, truePeak)
}
console.log('Highest decoded MP3 true peak', highest, 'dBTP.')
for (const [name, w, h] of [
  ['social.jpg', 1200, 630],
  ['cover.jpg', 1600, 900],
  ['cover.png', 1920, 1080],
  ...['poster', 'station', 'river', 'skyline', 'on-air', 'rescue'].map((k) => [k + '.jpg', 1920, 1080])
]) {
  const meta = await sharp(root + name).metadata()
  assert.deepEqual([meta.width, meta.height], [w, h])
}
console.log(
  'Release art and ' +
    files.length +
    ' audio files checked, including ' +
    Object.keys(lines).length +
    ' spoken captions.'
)
