// Capture the final build at a fixed 30 fps, independently of GPU
// readback speed. The original page UI stays in every playable shot.
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { capture } from './framing.mjs'
import { setup, edits } from './desk.mjs'
import { makeCard, cardFrame } from './card.mjs'

const proof = process.argv.includes('--proof')
const origin = process.env.LAB_URL || 'http://127.0.0.1:48419'
const root = '.work/film'
await mkdir(root + '/frames', { recursive: true })
const b = await chromium.launch({
  headless: true,
  args: ['--mute-audio'],
  ...(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {})
})
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: proof ? 1 : 1.5 })
const digest = (buf) => createHash('sha256').update(buf).digest('hex')
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const log = []
let frame = 0,
  pipe
try {
  const mod = p.waitForResponse((r) => r.url().endsWith('studio.wasm'))
  await p.goto(origin + '/play/')
  const hash = digest(await (await mod).body())
  if (hash !== digest(await readFile('public/play/studio.wasm'))) throw Error('stale WebAssembly')
  await p.waitForFunction(() => window.q)
  await p.evaluate(setup)
  const card = await makeCard(b, origin, true)
  if (!proof) {
    pipe = spawn(
      'ffmpeg',
      [
        '-y',
        '-nostdin',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-vf',
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-c:v',
        'libx264',
        '-crf',
        '14',
        '-threads',
        '4',
        '-preset',
        'fast',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        root + '/picture.mp4'
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] }
    )
    pipe.stdin.on('error', (err) => errors.push(err.message))
  }
  for (const [id, [name, length]] of edits.entries()) {
    console.log('Frame', frame, name)
    for (let k = 0; k < length; k++) {
      const isCard = name === 'slate'
      const state = isCard
        ? await cardFrame(card, k)
        : await p.evaluate(([i, j]) => q.frameForFilm(i, j), [id, k])
      if (errors.length) throw Error(errors.join(', '))
      if (!isCard) log.push({ frame, name, state })
      const keep = k === 0 || k === length - 1 || k === Math.floor(length / 2) || frame % 30 === 9
      if (!proof || keep) {
        const shot = await capture(isCard ? card : p, frame, proof)
        if (keep) await writeFile(root + '/frames/' + String(frame).padStart(4, '0') + '.jpg', shot)
        if (pipe && !pipe.stdin.write(shot)) await once(pipe.stdin, 'drain')
      }
      frame++
    }
  }
  if (pipe) {
    pipe.stdin.end()
    const [status] = await once(pipe, 'exit')
    pipe = null
    if (status !== 0) throw Error('video encoding failed')
  }
  await writeFile(root + '/timing.json', JSON.stringify({ hash, log }))
  console.log(proof ? 'Proofed' : 'Recorded', frame, 'frames from', hash)
} catch (e) {
  console.error('At frame', frame, await p.evaluate(() => window.q?.state()))
  await p.screenshot({ path: root + '/problem.png' })
  throw e
} finally {
  pipe?.kill()
  await b.close()
}
