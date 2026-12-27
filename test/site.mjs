import { createServer } from 'node:http'
import { once } from 'node:events'
// Clean-client checks for any path-prefixed deployment. The artificial
// embedding document only lives in the test browser.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit, firefox } from 'playwright'

const site = new URL(process.env.SITE_URL || 'http://127.0.0.1:48418/')
const address = (path) => new URL(path, site).href
const engine = process.env.BROWSER || 'chromium'
const opts =
  engine === 'chromium' && process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {}
const b = await { chromium, webkit, firefox }[engine].launch({ headless: true, ...opts })
const results = 'test-results/' + engine + '-site/'
await mkdir(results, { recursive: true })
let p, server
const errors = []
async function open(width, height, touch = false) {
  p = await b.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch && engine !== 'firefox',
    reducedMotion: 'reduce'
  })
  p.setDefaultTimeout(16000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  return p
}
const capture = (name) => p.screenshot({ path: results + name + '.jpg', quality: 91 })
async function playback(selector = 'video', original = false) {
  const media = p.locator(selector)
  await p.waitForFunction(
    (sel) => {
      const v = document.querySelector(sel)
      return v.error || v.currentTime > 0.35
    },
    selector,
    { timeout: 30000 }
  )
  const state = await media.evaluate((v) => ({
    url: v.currentSrc,
    controls: v.controls,
    error: v.error?.message,
    w: v.videoWidth,
    h: v.videoHeight,
    seconds: v.duration,
    muted: v.muted,
    paused: v.paused,
    frames: v.getVideoPlaybackQuality?.().totalVideoFrames,
    tracks: [...v.textTracks].map((t) => ({
      name: t.label,
      mode: t.mode,
      src: t.kind,
      count: t.cues?.length
    })),
    audio: v.webkitAudioDecodedByteCount || v.audioTracks?.length || null
  }))
  console.log('Video', state)
  assert.equal(state.error, undefined)
  assert.equal(state.url, address(original ? 'media/trailer.mp4' : 'media/trailer-720.mp4'))
  assert.equal(state.controls, true)
  assert.equal(state.w, original ? 1920 : 1280)
  assert.equal(state.h, original ? 1080 : 720)
  assert.ok(Math.abs(state.seconds - 48) < 0.1)
  assert.equal(state.muted, false)
  assert.equal(state.paused, false)
  await p.waitForFunction(
    (sel) =>
      [...document.querySelector(sel).textTracks].some((t) => t.mode === 'showing' && t.cues?.length >= 13),
    selector
  )
  await media.evaluate((v) => {
    v.currentTime = 19.24
  })
  await p.waitForFunction((sel) => {
    const v = document.querySelector(sel)
    return !v.seeking && v.currentTime > 19.36 && v.readyState >= 2
  }, selector)
  const captions = await media.evaluate((v) =>
    [...v.textTracks]
      .filter((t) => t.mode === 'showing')
      .flatMap((t) => Array.from(t.activeCues ?? [], (c) => c.text))
  )
  assert.equal(captions.length, 1, 'Only one active caption should be displayed')
  assert.match(captions[0], /glove/)
  await capture(selector === '#film' ? 'trailer-' + p.viewportSize().width : 'embed-' + state.h)
  await media.evaluate((v) => {
    v.currentTime = 46.75
  })
  await p.waitForFunction((sel) => document.querySelector(sel).ended, selector)
}
async function show(width, height, touch) {
  const page = await open(width, height, touch)
  const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
  await page.goto(site.href)
  await page.locator('#row i').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  const layout = await page.evaluate(() => {
    const play = document.querySelector('.cta a').getBoundingClientRect()
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      off: play.bottom > innerHeight || play.left < 0,
      buttons: [...document.querySelectorAll('a,button,summary')]
        .filter((n) => n.offsetWidth > 0 && !n.innerText.trim() && !n.getAttribute('aria-label'))
        .map((n) => n.outerHTML.slice(0, 100)),
      bad: [...document.links]
        .filter((a) => a.hash && !document.getElementById(a.hash.slice(1)))
        .map((a) => a.hash)
    }
  })
  assert.deepEqual(layout, { overflow: false, off: false, buttons: [], bad: [] })
  const download = page.locator('.options a[download][href$=".mp4"]')
  assert.equal(await download.evaluate((a) => a.href), address('media/trailer.mp4'))
  assert.match(await download.textContent(), /Original 1080p/)
  assert.equal(
    await page.locator('.options a[href$=".vtt"]').evaluate((a) => a.href),
    address('media/trailer.en.vtt')
  )
  const rows = await page
    .locator('.options summary, .options a')
    .evaluateAll((links) => links.map((a) => a.getBoundingClientRect().top))
  assert.ok(
    Math.max(...rows) - Math.min(...rows) < 6,
    'Trailer actions should fit on a single line at ' + width
  )
  await capture(width + '-hero')
  await click('#ident')
  await click('#step-in')
  assert.match(await page.textContent('#test-message'), /LEFT FOOT/)
  await capture(width + '-card')
  if (touch) await click('#pattern form button')
  else await page.keyboard.press('Escape')
  await page.locator('#pattern').waitFor({ state: 'hidden' })
  await click('#mic')
  await page.waitForFunction(() => document.querySelector('#outtake').currentTime > 0.13)
  assert.match(await page.textContent('#clip-cc'), /beautiful disaster/)
  if (width === 1440 || width === 390) {
    await click(width === 390 ? '#roll' : '#watch')
    await playback('#film')
    assert.ok(await page.locator('#outtake').evaluate((a) => a.paused))
  } else await click('#mic')
  await click('summary')
  await page.locator('details[open] .script').waitFor()
  await click('summary')
  await page.locator('#enlarge').scrollIntoViewIfNeeded()
  await page.locator('#shot').waitFor()
  // Firefox can expose the newly visible element before it selects its lazy source.
  await page.waitForFunction(() => document.querySelector('#shot').naturalWidth > 0)
  const firstStill = await page.locator('#shot').evaluate(async (img) => {
    await img.decode()
    return img.currentSrc
  })
  assert.equal(firstStill, address('media/station.jpg'))
  await click('[data-cam="river"]')
  await click('#enlarge')
  await page.locator('#lightbox[open]').waitFor()
  assert.equal(await page.textContent('#name'), 'Ferry Reach')
  if (touch) await click('#next')
  else await page.keyboard.press('ArrowRight')
  assert.equal(await page.textContent('#name'), 'Beacon Hill')
  await page.locator('#full-shot').evaluate((img) => img.decode())
  await click('#lightbox form button')
  for (const name of ['touch', 'pad', 'mouse', 'keys']) {
    await click('[data-device="' + name + '"]')
    assert.equal(await page.locator('#steps li').count(), 4)
    assert.equal(await page.getAttribute('[data-device="' + name + '"]', 'aria-pressed'), 'true')
  }
  await click('#row')
  await page.waitForFunction(() => document.querySelector('#complaint').textContent)
  await click('#row')
  await page
    .evaluate(async () => {
      const images = [...document.images].filter((n) => n.src)
      images.forEach((n) => (n.loading = 'eager'))
      await Promise.all(images.map((n) => n.decode()))
      return [...document.fonts].filter((f) => f.status === 'error').length
    })
    .then((bad) => assert.equal(bad, 0))
  await click('.cta .hard-button')
  await page.locator('#begin').waitFor()
  assert.equal(page.url(), address('play/'))
  await click('#home')
  await page.locator('#ident').waitFor()
  assert.equal(page.url(), site.href)
  assert.deepEqual(errors, [])
  console.log('Site and interactions passed', engine, width, height)
  await page.close()
}

async function withoutScripts() {
  const page = await b.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  await page.goto(site.href)
  const still = page.locator('#enlarge img:visible')
  assert.equal(await still.count(), 1)
  assert.equal(await still.evaluate((img) => img.naturalWidth), 1920)
  assert.equal(await page.locator('#film').evaluate((v) => v.controls), true)
  assert.equal(await page.locator('#film source').evaluate((s) => s.src), address('media/trailer-720.mp4'))
  await page.close()
}

async function embedded() {
  const page = await open(1100, 800, true)
  const html = `<!doctype html>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <iframe title="Game" allow="gamepad" src="${address('play/')}" width="960" height="540"></iframe>
    <video width="720" height="405" controls crossorigin="anonymous" preload="none" src="${address('media/trailer-720.mp4')}">
      <track default kind="captions" src="${address('media/trailer.en.vtt')}" srclang="en">
    </video><button onclick="const v=document.querySelector('video');v.addEventListener('playing',()=>v.querySelector('track').track.mode='showing',{once:true});v.play()">Play trailer</button>
    `
  server = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(html)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const other = 'http://127.0.0.1:' + server.address().port + '/'
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Unavailable', 'SecurityError')
      }
    })
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  page.on('requestfailed', (r) => {
    if (r.isNavigationRequest()) console.error(r.url(), r.failure())
  })
  await page.goto(other)
  const frame = page.frameLocator('iframe')
  await frame.locator('#begin').tap()
  await frame.locator('#topline').waitFor()
  await page.keyboard.press('2')
  assert.equal(await frame.locator('#place').textContent(), 'Ferry Reach')
  await page.keyboard.press('1')
  await page.keyboard.down('Enter')
  await frame.locator('body.holding').waitFor()
  const key = (await frame.locator('#direction').textContent()).endsWith('↑') ? 'ArrowUp' : 'ArrowDown'
  await page.keyboard.down(key)
  await frame.locator('#direction').filter({ hasText: 'Release' }).waitFor()
  await page.keyboard.up(key)
  await page.keyboard.up('Enter')
  assert.equal(await frame.locator('#count').textContent(), '01')
  const offset = await page.evaluate(() => scrollY)
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await frame.locator('#modal[data-panel="pause"]').waitFor()
  assert.equal(await page.evaluate(() => scrollY), offset)
  assert.match(await frame.locator('#panel-body').textContent(), /this tab only/)
  await page.locator('iframe').evaluate((f) => {
    f.width = 390
    f.height = 695
  })
  await frame.locator('[data-act="resume"]').tap()
  await frame.locator('[data-zone="2"]').tap()
  assert.equal(await frame.locator('#place').textContent(), 'Beacon Hill')
  assert.equal(page.url(), other)
  await page.click('button')
  await page.locator('video').scrollIntoViewIfNeeded()
  await playback()
  await page.locator('video').evaluate((v, url) => {
    v.src = url
  }, address('media/trailer.mp4'))
  await page.click('button')
  await playback('video', true)
  assert.deepEqual(errors, [])
  console.log('Framed keyboard, focus, touch, blocked storage, resize and cross-origin video passed')
  await page.close()
}

try {
  if (!process.argv.includes('--embed')) {
    await withoutScripts()
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
      [320, 568],
      [667, 375],
      [844, 390],
      [768, 1024]
    ])
      await show(w, h, w < 1000)
  }
  await embedded()
} catch (e) {
  console.error(errors)
  if (p && !p.isClosed()) {
    await capture('failure').catch(() => {})
    console.error(
      await p.evaluate(() => [
        location.href,
        document.activeElement.id,
        document.querySelector('video')?.error?.message
      ])
    )
  }
  throw e
} finally {
  await b.close()
  server?.close()
}
