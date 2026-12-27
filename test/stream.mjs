// Use fresh Chromium contexts and the ordinary page. The first take runs
// uninterrupted. The second jumps beyond the buffer while data is arriving.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:48418/')
const web = new URL('media/trailer-720.mp4', base).href
const original = new URL('media/trailer.mp4', base).href
const still = new URL('media/station.jpg', base).href
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
const connection = {
  offline: false,
  latency: 90,
  downloadThroughput: 512 * 1024,
  uploadThroughput: 256 * 1024,
  connectionType: 'cellular4g'
}

async function open(direct = false) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  })
  const client = await page.context().newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Network.setCacheDisabled', { cacheDisabled: true })
  await client.send('Network.emulateNetworkConditions', connection)
  const requests = []
  let galleryRequested = false
  page.on('request', (req) => {
    if ([web, original].includes(req.url())) requests.push([req.url(), req.headers().range])
    if (req.url() === still) galleryRequested = true
  })
  await page.goto(direct ? new URL('#trailer', base).href : base.href, { waitUntil: 'domcontentloaded' })
  await page.locator('#roll').waitFor()
  const film = page.locator('#film')
  assert.equal(await film.locator('source').evaluate((s) => s.src), web)
  assert.equal(await page.locator('.options a[download][href$=".mp4"]').evaluate((a) => a.href), original)
  assert.equal(requests.length, 0, 'The player should wait for a gesture')
  await film.evaluate((v) => {
    const start = performance.now()
    const log = (v.telemetry = {
      waits: [],
      started: null,
      cues: [],
      overlap: [],
      finished: null,
      paused: [],
      transferred: 0
    })
    v.addEventListener('playing', () => {
      log.started ??= performance.now() - start
    })
    v.addEventListener('waiting', () => {
      if (log.started !== null && !v.seeking && !v.ended) log.waits.push(v.currentTime)
    })
    v.addEventListener('timeupdate', () => {
      const active = [...v.textTracks]
        .filter((t) => t.mode === 'showing')
        .flatMap((t) => [...(t.activeCues || [])])
      if (active.length > 1) log.overlap.push(v.currentTime)
      for (const c of active) if (!log.cues.includes(c.startTime)) log.cues.push(c.startTime)
      if (!log.transferred && v.buffered.length && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.05)
        log.transferred = performance.now() - start
    })
    v.addEventListener('pause', () => {
      if (!v.ended) log.paused.push(v.currentTime)
    })
    v.addEventListener('ended', () => {
      log.finished = performance.now() - start
    })
  })
  await page.tap(direct ? '#roll' : '#watch')
  await page.waitForFunction(() => document.querySelector('#film').currentTime > 0.35, null, {
    timeout: 20000
  })
  assert.equal(galleryRequested, false, 'An offscreen still competed with the first video frames')
  assert.ok(requests.length && requests.every(([url]) => url === web), 'Only the web edition should stream')
  return { page, film, requests }
}

try {
  const { page, film, requests } = await open()
  await page.waitForFunction(() => document.querySelector('#film').telemetry.finished !== null, null, {
    timeout: 85000
  })
  const metrics = await film.evaluate((v) => ({
    ...v.telemetry,
    duration: v.duration,
    size: [v.videoWidth, v.videoHeight],
    audioBytes: v.webkitAudioDecodedByteCount,
    volume: v.volume,
    muted: v.muted,
    frames: v.getVideoPlaybackQuality().totalVideoFrames,
    dropped: v.getVideoPlaybackQuality().droppedVideoFrames
  }))
  console.log('Playback at 512 KiB/s with 90 ms latency', metrics)
  assert.ok(requests.every(([url]) => url === web))
  assert.deepEqual(metrics.size, [1280, 720])
  assert.equal(metrics.duration, 48)
  assert.equal(metrics.muted, false)
  assert.ok(metrics.volume > 0 && metrics.audioBytes > 1000000, 'Stereo audio did not decode')
  assert.deepEqual(metrics.waits, [])
  assert.deepEqual(metrics.paused, [])
  assert.deepEqual(metrics.overlap, [])
  assert.equal(metrics.cues.length, 13)
  assert.ok(metrics.frames >= 1439)
  // A cached response or an ineffective throttle should not pass as a cold stream.
  assert.ok(metrics.transferred > 22000 && metrics.transferred < metrics.finished)
  await page.close()

  const seek = await open(true)
  const end = await seek.film.evaluate((v) => v.buffered.end(v.buffered.length - 1))
  assert.ok(end < 35, 'Test must seek outside the initial buffer')
  await seek.film.evaluate((v) => {
    v.currentTime = 35.2
  })
  await seek.page.waitForFunction(
    () => {
      const v = document.querySelector('#film')
      return !v.seeking && !v.paused && v.currentTime > 35.55
    },
    null,
    { timeout: 16000 }
  )
  assert.ok(
    seek.requests.some(([, r]) => /^bytes=[1-9]/.test(r)),
    JSON.stringify(seek.requests)
  )
  await seek.film.evaluate(async (v) => {
    v.pause()
    v.querySelector('track').track.mode = 'disabled'
    v.muted = true
    v.currentTime = 19.2
    await v.play()
  })
  await seek.page.waitForFunction(
    () => {
      const v = document.querySelector('#film')
      return !v.seeking && v.currentTime > 19.45 && v.currentTime < 22
    },
    null,
    { timeout: 16000 }
  )
  const modes = await seek.film.evaluate((v) => [v.muted, v.controls, v.querySelector('track').track.mode])
  assert.deepEqual(modes, [true, true, 'disabled'])
  const shown = await seek.film.evaluate(async (v) => {
    v.muted = false
    v.querySelector('track').track.mode = 'showing'
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    return [...v.textTracks]
      .filter((t) => t.mode === 'showing')
      .flatMap((t) => Array.from(t.activeCues || [], (c) => c.text))
  })
  assert.equal(shown.length, 1)
  assert.match(shown[0], /glove/)
  console.log(
    'Forward and backward seeks, pause, resume, mute and caption choices passed.',
    seek.requests.map(([, range]) => range)
  )
} finally {
  await browser.close()
}
