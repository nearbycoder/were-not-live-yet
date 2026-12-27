// Verify every deployed file against a local build. Sends no credentials.
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extname } from 'node:path'

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:48418/')
if (!base.pathname.endsWith('/')) throw Error('SITE_URL must end in /')
const digest = (b) => createHash('sha256').update(b).digest('hex')
const client = 'https://games.nearbycoder.com'
const include = {
  '.wasm': /application\/wasm/,
  '.js': /(application|text)\/javascript/,
  '.mp3': /audio\/(mpeg|mp3)/,
  '.mp4': /video\/mp4/,
  '.vtt': /text\/vtt/,
  '.jpg': /image\/jpeg/,
  '.png': /image\/png/,
  '.webp': /image\/webp/,
  '.css': /text\/css/,
  '.html': /text\/html/,
  '.svg': /image\/svg\+xml/
}
const root = 'dist'
const list = []
async function walk(prefix = '') {
  for (const e of await readdir(root + '/' + prefix, { withFileTypes: true })) {
    const path = prefix + e.name
    if (e.isDirectory()) {
      await walk(path + '/')
      continue
    }
    if (path === '.nojekyll') continue
    const known = Object.hasOwn(include, extname(path)) || ['.woff2', '.txt'].includes(extname(path))
    assert.ok(e.isFile() && !e.name.startsWith('.') && known, 'unexpected release file ' + path)
    list.push(path)
  }
}
await walk()
const req = async (path, headers = {}) =>
  fetch(new URL(path, base), {
    cache: 'no-store',
    headers: { Origin: client, ...headers },
    signal: AbortSignal.timeout(60000)
  })
const total = list.length
let sent = 0
async function channel() {
  while (list.length) {
    const path = list.pop()
    const real = path.replace(/index\.html$/, '')
    const r = await req(real)
    assert.equal(r.status, 200, real + ' returned ' + r.status)
    assert.equal(r.url, new URL(real, base).href, 'unexpected redirect for ' + path)
    const type = include[extname(path)]
    if (type) assert.match(r.headers.get('content-type') || '', type, path)
    if (path.startsWith('media/') || path.startsWith('audio/')) {
      assert.ok(['*', client].includes(r.headers.get('access-control-allow-origin')), path + ' without CORS')
    }
    const remote = Buffer.from(await r.arrayBuffer()),
      local = await readFile(root + '/' + path)
    assert.equal(digest(remote), digest(local), 'bytes differ for ' + path)
    sent += remote.length
    if (path.endsWith('.wasm')) {
      const mod = await WebAssembly.compile(remote)
      assert.deepEqual(WebAssembly.Module.imports(mod), [])
      assert.ok(WebAssembly.Module.exports(mod).some((e) => e.name === 'studio_step'))
      console.log('Blood WASM', digest(remote))
    }
    if (path === 'play/game.js') {
      assert.doesNotMatch(remote.toString(), /DeskTest|window\.q\s*=|frameForFilm/)
      assert.match(remote.toString(), /studio_step/)
    }
  }
}
await Promise.all([channel(), channel(), channel(), channel()])
for (const file of ['media/trailer.mp4', 'media/trailer-720.mp4', 'audio/disaster.mp3']) {
  const local = await readFile(root + '/' + file)
  for (const start of [0, Math.floor(local.length * 0.73), local.length - 256]) {
    const end = start + 255
    const partial = await req(file, { Range: 'bytes=' + start + '-' + end })
    assert.equal(partial.status, 206, file + ' byte range')
    assert.equal(partial.headers.get('content-range'), 'bytes ' + start + '-' + end + '/' + local.length)
    assert.ok(
      ['*', client].includes(partial.headers.get('access-control-allow-origin')),
      file + ' range CORS'
    )
    const data = Buffer.from(await partial.arrayBuffer())
    assert.deepEqual(data, local.subarray(start, end + 1))
  }
}
console.log(
  total + ' files match ' + base.href + ' byte for byte (' + sent + ' bytes). CORS and media ranges passed.'
)
