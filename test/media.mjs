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
const web = root + 'trailer-720.mp4'
const captions = await readFile(root + 'trailer.en.vtt', 'utf8')

async function checkFilm(path, width, height) {
  const { streams } = probe(path)
  const movie = await readFile(path)
  const [video, audio, subs] = streams
  assert.equal(streams.length, 3)
  assert.deepEqual(
    [video.codec_name, video.width, video.height, video.pix_fmt, video.avg_frame_rate, +video.nb_frames],
    ['h264', width, height, 'yuv420p', '30/1', 1440]
  )
  assert.deepEqual([audio.codec_name, +audio.sample_rate, audio.channel_layout], ['aac', 48000, 'stereo'])
  assert.deepEqual([subs.codec_name, subs.tags.language, subs.disposition.forced], ['mov_text', 'eng', 0])
  for (const s of [video, audio]) {
    assert.ok(Math.abs(+s.duration - 48) < 0.04)
    assert.equal(+s.start_time, 0)
  }
  assert.ok(movie.indexOf('moov') > 0 && movie.indexOf('moov') < movie.indexOf('mdat'), 'fast start')
  const embedded = ff('ffmpeg', [
    '-nostdin',
    '-v',
    'error',
    '-i',
    path,
    '-map',
    '0:s:0',
    '-f',
    'webvtt',
    'pipe:1'
  ])
  const hashes = ff('ffmpeg', [
    '-nostdin',
    '-v',
    'error',
    '-i',
    path,
    '-map',
    '0:a:0',
    '-map',
    '0:s:0',
    '-c',
    'copy',
    '-f',
    'streamhash',
    '-hash',
    'sha256',
    'pipe:1'
  ])
    .split('\n')
    .filter((line) => /^[01],/.test(line))
  assert.equal(hashes.length, 2)
  return { video, embedded, hashes }
}
const master = await checkFilm(file, 1920, 1080)
const stream = await checkFilm(web, 1280, 720)
assert.deepEqual(stream.hashes, master.hashes, 'AAC and MOV text packets must be stream copies')
assert.equal(stream.embedded, master.embedded, 'subtitle timings must be identical')
assert.ok(+stream.video.bit_rate >= 2000000 && +stream.video.bit_rate <= 2400000)
const { packets } = JSON.parse(
  ff('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_packets',
    '-show_entries',
    'packet=pts_time,size,flags',
    '-of',
    'json',
    web
  ])
)
// Measure every consecutive second, including bursts that straddle integer timestamps.
function rollingPeak(frames) {
  let sum = 0,
    peak = 0
  for (const [i, frame] of frames.entries()) {
    sum += Number(frame.size)
    if (i >= 30) sum -= Number(frames[i - 30].size)
    peak = Math.max(peak, sum * 8)
  }
  return peak
}
const networkPeak = rollingPeak(packets)
// Budget the opening separately so an immediate tap can share the connection
// with the poster and hero image while those files are still in flight.
const firstBits = (seconds) =>
  packets.slice(0, seconds * 30).reduce((bits, p) => bits + Number(p.size) * 8, 0)
const opening = firstBits(1)
assert.ok(opening <= 1150000 && firstBits(3) <= 3200000, 'opening exceeds the cold-start budget')
packets.sort((a, b) => Number(a.pts_time) - Number(b.pts_time))
assert.equal(packets.length, 1440)
assert.ok(packets[0].flags.includes('K'))
let key = 0
for (const [i, frame] of packets.entries()) {
  assert.ok(Math.abs(+frame.pts_time - i / 30) < 0.00001, 'native frame timing')
  if (frame.flags.includes('K')) key = i
  assert.ok(i - key < 60, 'over two seconds between keyframes')
}
const peakRate = Math.max(networkPeak, rollingPeak(packets))
assert.ok(peakRate <= 2850000, 'web stream exceeds rolling peak budget')
ff('ffmpeg', [
  '-nostdin',
  '-xerror',
  '-v',
  'error',
  '-i',
  web,
  '-map',
  '0:v',
  '-map',
  '0:a',
  '-f',
  'null',
  '-'
])
console.log(
  '720p stream decoded.',
  stream.video.bit_rate,
  'bps average,',
  opening,
  'bits in the opening second,',
  peakRate,
  'bps peak, audio and subtitles preserved.'
)
const clean = (text) =>
  text
    .replace(/WEBVTT|\[.*?\]|[0-9:.]+ --> [0-9:.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const text = clean(captions)
assert.equal(clean(master.embedded), text)
const cues = (vtt) =>
  Array.from(
    vtt.matchAll(/(?:00:)?00:(\d+\.\d+) --> (?:00:)?00:(\d+\.\d+)\n([\s\S]*?)(?=\n\n|$)/g),
    ([, a, b, words]) => [+a, +b, words.trim().replace(/\s+/g, ' ')]
  )
const cards = cues(captions)
assert.equal(cards.length, 13)
assert.deepEqual(cues(master.embedded), cards, 'MP4 and WebVTT captions must agree, including sound cues')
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
