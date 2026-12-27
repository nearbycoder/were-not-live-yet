// Assemble the approved original recordings. No account credentials,
// private generation data or extra assets are needed to remix the cut.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

mkdirSync('.work/film', { recursive: true })
const root = '.work/film/'
const rate = 48000,
  seconds = 48
const mix = new Float32Array(seconds * rate * 2)
const voices = [
  [0.26, 'forty'],
  [4.4, 'apart'],
  [8.13, 'count'],
  [14.92, 'shot'],
  [18.64, 'ahead'],
  [23.46, 'lucky'],
  [27.16, 'gold']
]
const cache = new Map()
// Match the original cut's fader positions when mixing from the quieter
// standalone encodes. The movie has its own true peak limiter.
const headroom = JSON.parse(readFileSync('art/headroom.json', 'utf8'))
const db = (n) => 10 ** (n / 20)
const clamp = (t) => Math.max(0, Math.min(1, t))
const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-y', '-nostdin', '-hide_banner', '-nostats', ...args], {
    maxBuffer: 80 * 1024 * 1024
  })
  if (r.status !== 0) throw Error(r.stderr?.toString() || r.error)
  return r
}
function stem(name) {
  if (cache.has(name)) return cache.get(name)
  const b = ffmpeg(
    '-i',
    'public/audio/' + name + '.mp3',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-f',
    'f32le',
    'pipe:1'
  ).stdout
  const raw = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
  cache.set(name, raw)
  return raw
}
const words = voices.map(([at, name]) => [at, at + stem(name).length / (rate * 2)])
function duck(t) {
  let v = 1
  for (const [a, b] of words) {
    const k = clamp((t - (a - 0.27)) / 0.28) * clamp((b + 0.41 - t) / 0.45)
    v = Math.min(v, 1 - k * (t < 9.6 ? 0.11 : 0.54))
  }
  return v
}
function put(name, at, gain = 0, speed = 1, pan = 0, curve = null, until = seconds) {
  const data = stem(name)
  const trim = db(gain + (headroom[name] || 0))
  const l = Math.sqrt(1 - pan),
    r = Math.sqrt(1 + pan)
  const start = Math.round(at * rate),
    end = Math.min(Math.floor(until * rate), Math.floor(start + (data.length / 2 - 1) / speed))
  for (let i = start; i < end; i++) {
    const time = (i - start) * speed,
      index = Math.floor(time) * 2,
      u = time % 1
    const f = trim * (curve ? curve(i / rate) : 1)
    mix[i * 2] += (data[index] * (1 - u) + data[index + 2] * u) * f * l
    mix[i * 2 + 1] += (data[index + 1] * (1 - u) + data[index + 3] * u) * f * r
  }
}
put('signal', 0, -0.4, 1, 0, duck)
for (const [at, line] of voices) put(line, at, 0.5)
put('rocker', 0.085, -9, 0.92, -0.23)
put('rocker', 7.89, -8, 1.06)
for (const [a, b, pan] of [
  [8.74, 10.23, -0.47],
  [11.23, 13.23, -0.16],
  [16, 18.055, 0.18]
]) {
  put('snip', a, -7, 0.99, pan)
  put('pin', b, -6, 1.04, pan)
  put('bell', b + 0.052, -13, 1.25, pan)
}
for (const time of [11.67, 12.23, 16.27, 16.63, 17, 17.37]) put('pin', time, -11, 1.25)
const flick = (time, i, pan, level = -11) =>
  put('bone' + ((i % 4) + 1), time, level, 0.91 + ((i * 337) % 22) * 0.01, pan)
for (let i = 0; i < 11; i++) flick(13.562 + i / 12, i, -0.5 + 0.021 * i, -10)
put('dock', 14.07, -6, 0.79, 0.045)
put('bell', 14.22, -13, 1.54)
put('crank', 14.85, -16, 3.16)
for (let i = 0; i < 36; i++) flick(18.635 + i / 12, i, -0.73 + i * 0.04, -9.7)
put('dock', 21.277, -6, 0.89, 0.6)
put('cascade', 21.43, -5, 1.45, 0.235, (t) => clamp((23.303 - t) / 0.19))
put('cascade', 22.18, -6, 2.46, -0.37, (t) => clamp((23.266 - t) / 0.11))
put('bell', 23.238, -14, 0.87, 0.17, (t) => clamp((23.81 - t) / 0.39))
put('crank', 24.641, -12.5, 2.58)
put('dock', 26.163, -5, 0.85, 0.42)
put('rocker', 26.985, -2, 0.91, 0.48)
put('pin', 29.67, -6, 0.81, -0.48)
const { log } = JSON.parse(readFileSync(root + 'timing.json', 'utf-8'))
let number = 0
for (const { frame, name, state } of log) {
  if (name !== 'air' || state.air === number) continue
  number = state.air
  if (number % 2 === 1 || frame % 2 === 0)
    flick(frame / 30, frame, 0.58 * Math.sin(frame * 0.03), frame < 907 ? -12 : -10)
}
for (let i = 0; i < 4; i++) put('cascade', 30.3 + i * 3.17, -10.3, 1.08 + 0.045 * i, 0.3 * Math.sin(i * 2))
put('ovation', 39.88, -4, 1, 0, (t) => clamp((47.81 - t) / 1.88) * clamp((t - 39.88) / 0.42))
put('bell', 42.886, -12, 1.19)
const raw = root + 'master.pcm'
writeFileSync(raw, new Uint8Array(mix.buffer))
const input = ['-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', raw]
const stats = ffmpeg(
  ...input,
  '-af',
  'loudnorm=I=-16:TP=-1.9:LRA=14:print_format=json',
  '-f',
  'null',
  '-'
).stderr.toString()
const measure = JSON.parse(stats.slice(stats.lastIndexOf('{'), stats.lastIndexOf('}') + 1))
const gain = Math.min(-16 - Number(measure.input_i), 3.5)
console.log('Source mix', measure.input_i, 'LUFS', measure.input_tp, 'dBTP, gain', gain.toFixed(2))
ffmpeg(
  ...input,
  '-af',
  'volume=' + gain + 'dB,alimiter=limit=0.79:level=false:latency=1',
  '-c:a',
  'pcm_s24le',
  root + 'mix.wav'
)
