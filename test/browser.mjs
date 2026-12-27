// Exercise input, pause navigation and full broadcasts in a loopback
// copy. The driver is compiled separately from the release entry point.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium, firefox, webkit } from 'playwright'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
process.argv.push('--build-only')
await import('./acceptance.mjs')
const port = process.env.TEST_PORT || '48420'
const host = 'http://127.0.0.1:' + port
const server = spawn(process.execPath, ['tools/serve.mjs', '.work/control-test'], {
  env: { ...process.env, PORT: port },
  stdio: ['ignore', 'pipe', 'inherit']
})
const ready = Promise.race([
  once(server.stdout, 'data'),
  once(server, 'exit').then(() => {
    throw Error('test server exited')
  })
])
const screens = [
  [1366, 768],
  [320, 568],
  [390, 844],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1440, 900]
]
const engine = process.env.BROWSER || 'chromium'
let b
try {
  await ready
  b = await { chromium, firefox, webkit }[engine].launch({
    headless: true,
    ...(engine === 'chromium' && process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {})
  })
  await mkdir('test-results', { recursive: true })
  for (const [width, height] of screens) {
    const blocked = width === 390
    const page = await b.newPage({
      viewport: { width, height },
      hasTouch: width < 1024,
      deviceScaleFactor: width < 450 ? 2 : 1
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    try {
      await page.goto(host + '/play/?test=all' + (blocked ? '&blocked' : ''))
      await page.waitForFunction(() => window.failure || window.q?.progress === 'PASS', null, {
        timeout: 65000
      })
      const summary = await page.evaluate(() => ({
        failure: window.failure,
        results: window.q?.results,
        private: !!window.q?.app.book.private
      }))
      assert.ok(!summary.failure, summary.failure)
      assert.equal(summary.results.length, 8)
      assert.ok(summary.results.every((t) => t.air === 328))
      assert.ok(summary.results.slice(0, 4).every((t) => t.replayed && t.falls > 0 && t.saves === 1))
      assert.ok(summary.results.slice(4).every((t) => t.challenge && t.falls === 0))
      assert.equal(summary.private, blocked)
      assert.deepEqual(errors, [])
      console.log(engine, width + '×' + height, blocked ? 'without storage' : '', '8 broadcasts passed')
    } catch (e) {
      console.log(width, height, errors, await page.evaluate(() => window.q?.state()))
      await page.screenshot({ path: 'test-results/failed-' + width + '.png' })
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await b?.close()
  server.kill()
}
