// Prepare one new studio take without overwriting the release recordings.
// Give the input file, clip name and selected region in seconds.
import { readFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { lines } from '../src/dialogue.js'

const [input, name, from, to] = process.argv.slice(2)
const length = Number(to) - Number(from)
if (!input || !/^[a-z0-9-]+$/.test(name) || !(Number(from) >= 0 && Number.isFinite(length) && length > 0))
  throw Error('Usage: node tools/master.mjs recording.wav clip-name start end')
mkdirSync('.work/masters', { recursive: true })
const out = '.work/masters/' + name + '.mp3'
const headroom = JSON.parse(readFileSync('art/headroom.json', 'utf8'))
const voice = Object.hasOwn(lines, name)
const stereo = ['signal', 'after-hours', 'fanfare', 'ovation'].includes(name)
const target = name === 'after-hours' ? -22 : name === 'ovation' ? -20 : -18
const ceiling = voice || stereo ? -2 : -3
const fx = voice ? 'highpass=f=80,' : name === 'ovation' ? 'afade=t=out:st=7.4:d=1.47,' : ''
function encode(...args) {
  const r = spawnSync('ffmpeg', ['-y', '-nostdin', '-hide_banner', '-nostats', ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw Error(r.stderr || r.error)
  return r.stderr
}
const cut = ['-ss', from, '-t', length.toFixed(4), '-i', input]
const log = encode(
  ...cut,
  '-af',
  fx + 'loudnorm=I=' + target + ':LRA=12:TP=' + ceiling + ':print_format=json',
  '-f',
  'null',
  '-'
)
const meter = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1))
// Impacts shorter than a 400 ms loudness block use peak alone.
const loudness = meter.input_i === '-inf' ? -Infinity : Number(meter.input_i)
const gain = Math.min(target - loudness, ceiling - Number(meter.input_tp)) - (headroom[name] || 0)
if (!Number.isFinite(gain)) throw Error('No measurable audio in the chosen region')
const fade = Math.min(0.08, length * 0.15)
const filters =
  fx +
  'volume=' +
  gain +
  'dB,afade=t=in:d=' +
  Math.min(0.009, fade) +
  ',afade=t=out:st=' +
  (length - fade) +
  ':d=' +
  fade
encode(
  ...cut,
  '-af',
  filters,
  '-ac',
  stereo ? '2' : '1',
  '-ar',
  '48000',
  '-codec:a',
  'libmp3lame',
  '-b:a',
  stereo ? '192k' : '112k',
  '-map_metadata',
  '-1',
  out
)
const decoded = encode('-i', out, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-')
const peak = Number(decoded.match(/Peak:\s+(-?[0-9.]+) dBFS/)?.[1])
console.log(out, peak, 'dBTP')
if (!(peak <= -1)) throw Error('Increase the trim in art/headroom.json and render again.')
