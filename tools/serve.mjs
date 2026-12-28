import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
const root = resolve(process.argv[2] || 'dist')
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json'
}
const port = +(process.env.PORT || 48418)
createServer((req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (url.endsWith('/')) url += 'index.html'
    const file = resolve(root, '.' + url)
    if (!file.startsWith(root + sep)) throw Error()
    const st = statSync(file)
    if (st.isDirectory()) {
      res.writeHead(301, { Location: url + '/' })
      res.end()
      return
    }
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    const start = +(range?.[1] || 0)
    const end = Math.min(st.size - 1, +(range?.[2] || st.size - 1))
    if (range && (start > end || start >= st.size)) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + st.size })
      res.end()
      return
    }
    const headers = {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    }
    if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === 'HEAD' || !st.size) res.end()
    else {
      const stream = createReadStream(file, { start, end })
      res.on('close', () => stream.destroy())
      stream.on('error', () => res.destroy())
      stream.pipe(res)
    }
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
