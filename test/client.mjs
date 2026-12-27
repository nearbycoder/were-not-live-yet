// Run against an ordinary static build. No access to the game object,
// internal clock, special route, save injection or private test entry.
import { readFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { chromium, webkit, firefox } from 'playwright'
import { Camera } from '../src/scene/camera.js'
import { Studio } from '../src/studio.js'
import { Glass } from '../src/glass.js'

const base = process.env.SITE_URL || 'http://127.0.0.1:48418/'
const engine = process.env.BROWSER || 'chromium'
const kind = process.argv[2] || 'keys'
const full = process.argv.includes('--full')
const launch =
  engine === 'chromium' && process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {}
const b = await { chromium, webkit, firefox }[engine].launch({ headless: true, ...launch })
const viewport = kind === 'touch' ? { width: 390, height: 844 } : { width: 1366, height: 768 }
const errors = []
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const destination = 'test-results/' + engine + '-' + kind
await mkdir(destination, { recursive: true })
const page = await b.newPage({
  viewport,
  hasTouch: kind === 'touch',
  isMobile: kind === 'touch',
  deviceScaleFactor: kind === 'touch' ? 2 : 1
})
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const snap = (name) => page.screenshot({ path: destination + '/' + name + '.jpg', quality: 91 })
const waitForText = (sel, exact, timeout = 3000) =>
  page.waitForFunction(([s, v]) => document.querySelector(s)?.textContent === v, [sel, exact], { timeout })
const text = (s) => page.locator(s).textContent()
const sleepFrame = (ms) => page.waitForTimeout(ms)
assert.ok(['mouse', 'touch', 'keys', 'pad'].includes(kind))
const key = kind === 'pad' ? await virtualPad() : page.keyboard
const num = (v) => String(v).padStart(2, '0')

// Replace only the browser's source of controller samples. The stock
// client still polls once per frame and must see both press and release.
async function virtualPad() {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
    const pad = { mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
  })
  const indices = {
    Enter: 0,
    Back: 1,
    Shift: 2,
    Escape: 9,
    ArrowUp: 12,
    ArrowDown: 13,
    ArrowLeft: 14,
    ArrowRight: 15
  }
  const set = (name, pressed) =>
    page.evaluate(
      ([index, pressed]) => {
        Object.assign(navigator.getGamepads()[0].buttons[index], { pressed, value: Number(pressed) })
        return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))
      },
      [indices[name], pressed]
    )
  return {
    down: (name) => set(name, true),
    up: (name) => set(name, false),
    async press(name) {
      await set(name, true)
      await set(name, false)
    }
  }
}

async function playKeys() {
  await key.press('Enter')
  await page.locator('#topline').waitFor()
  if (kind === 'pad') {
    await key.press('Escape')
    await page.locator('#modal[data-panel=pause]').waitFor()
    await key.press('ArrowDown')
    await key.press('ArrowDown')
    await key.press('Enter')
    await page.locator('#modal[data-panel=settings]').waitFor()
    await key.press('Enter')
    assert.equal(await page.locator('[data-toggle=muted]').getAttribute('aria-pressed'), 'true')
    await key.press('Enter')
    await key.press('ArrowDown')
    await key.press('ArrowLeft')
    assert.equal(await page.locator('[data-setting=music]').inputValue(), '55')
    await key.press('ArrowRight')
    await key.press('Back')
    await key.press('Enter')
    await page.locator('#modal').waitFor({ state: 'hidden' })
    console.log('Virtual gamepad navigated pause, mute, mixer, back and resume')
  }
  await sleepFrame(480)
  for (let i = 0; i < 18; i++) {
    await key.down('Enter')
    await page.waitForFunction(() => document.body.classList.contains('holding'))
    for (let leg = 0; leg < 1 + 2 * Math.floor(i / 6); leg++) {
      const guide = await text('#direction')
      const arrow = ['↑', '↓', '←', '→'].find((x) => guide.endsWith(x))
      assert.ok(arrow, 'expected direction, saw ' + guide)
      const name = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' }[arrow]
      if (leg % 2) await key.down('Shift')
      await key.down(name)
      await page.waitForFunction((t) => document.getElementById('direction').textContent !== t, guide, {
        timeout: 2800
      })
      await key.up(name)
      if (leg % 2) await key.up('Shift')
      assert.notEqual(await text('#signal'), 'Spill')
    }
    assert.match(await text('#direction'), /Release/)
    await key.up('Enter')
    await waitForText('#count', num(i + 1))
    if (i % 6 === 5) {
      console.log(i + 1, 'gates out')
      await sleepFrame(620)
    }
  }
  await snap('cleared')
  await key.press('Enter')
  await waitForText('#direction', 'Switch the studio live')
  await key.press('Enter')
  await waitForText('#direction', 'Push the gold starter')
  await sleepFrame(395)
  await snap('gold')
  await key.press('Enter')
  await page.locator('body.broadcasting').waitFor()
  await page.waitForFunction(() => document.getElementById('air-count').textContent === '328', null, {
    timeout: 42000
  })
  await snap('all-on-air')
  await page.locator('body[data-scene=closing]').waitFor()
  await sleepFrame(4200)
  await snap('porches')
  await page.locator('#modal[data-panel=end]').waitFor({ timeout: 19000 })
  assert.deepEqual(await page.locator('.tally-card dd').allTextContents(), ['328', '0', '0'])
  await snap('win')
  await key.press('Enter')
  await waitForText('#count', '00')
  await key.press('Escape')
  await page.locator('#modal[data-panel=pause]').waitFor()
  console.log('real-time broadcast and replay passed')
}

async function playPointer(bytes) {
  // Derive coordinates from the same public layout contract that
  // renders a guide. All operations below are browser input events.
  const t = await Studio.load(bytes)
  const { width: w, height: h } = viewport
  const view = new Camera()
  view.resize(w, h)
  const glass = Object.assign(Object.create(Glass.prototype), {
    view,
    w,
    h,
    table: t,
    small: w < 630 || h <= 525,
    tiny: h <= 525
  })
  const touch = kind === 'touch'
  const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
  await click('#begin')
  await sleepFrame(310)
  const header = await page.locator('#topline').boundingBox(),
    desk = await page.locator('#desk').boundingBox()
  view.limits(
    header.y + header.height + (view.portrait && !view.short ? 40 : 0),
    desk.height,
    Math.max(0, header.x - (view.short ? 11 : 22))
  )
  const cdp = touch ? await page.context().newCDPSession(page) : null
  const point = async (type, x, y) => {
    if (touch) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: type === 'End' ? [] : [{ x, y, id: 1, radiusX: 3, radiusY: 3 }]
      })
    } else if (type === 'Start') {
      await page.mouse.move(x, y)
      await page.mouse.down()
    } else if (type === 'End') await page.mouse.up()
    else await page.mouse.move(x, y)
  }
  const camera = async (i) => {
    await click('[data-zone="' + i + '"]')
    view.home(i, true)
    view.compose(t, 0, 0, 'play', false)
    await sleepFrame(704)
  }
  const lift = async (i) => {
    const g = t.gates[i],
      [x, y] = glass.marker(g)
    const { dir, scale } = glass.guide(g, [x, y])
    await point('Start', x, y)
    await page.waitForFunction(() => document.body.classList.contains('holding'))
    await sleepFrame(90)
    for (let j = 0; j < g.path.length; j++) {
      const [u, v] = g.path[j - 1] || [0, 0],
        [u1, v1] = g.path[j]
      if (j % 2 && !touch) await page.mouse.down({ button: 'right' })
      for (let k = 1; k <= 13; k++) {
        const f = k / 13
        await point(
          'Move',
          x + ((u + (u1 - u) * f) * scale) / 1000,
          y + (dir * (v + (v1 - v) * f) * scale) / 1000
        )
        await sleepFrame(14)
      }
      if (j % 2 && !touch) await page.mouse.up({ button: 'right' })
      await sleepFrame(111)
      if (j === 0) await snap('grip-' + (i + 1))
    }
    assert.match(await text('#direction'), /Release/, 'gate ' + (i + 1))
    await point('End')
    await sleepFrame(116)
  }
  await camera(0)
  await lift(0)
  await lift(1)
  await waitForText('#count', '02')
  const a = t.tiles[11],
    tile = view.project(a.x, 1.17, a.z)
  await point('Start', ...tile)
  await point('End')
  await waitForText('#signal', 'Spill')
  const g = t.gates[1]
  const ring = view.project(g.x, 0.18, g.z)
  await point('Start', ...ring)
  await sleepFrame(369)
  await snap('save')
  await waitForText('#signal', 'Rehearsal', 5000)
  await point('End')
  await waitForText('#count', '01')
  assert.equal(await text('#early'), '18')
  await camera(1)
  await lift(6)
  await waitForText('#count', '02')
  await camera(2)
  await lift(17)
  await waitForText('#count', '03')
  await click('#pause')
  await click('[data-act="settings"]')
  await click('[data-toggle="reduced"]')
  await click('[data-toggle="captions"]')
  await click('[data-act="close"]')
  await click('[data-act="resume"]')
  await page.reload()
  await page.locator('#begin').waitFor()
  assert.match(await text('#begin-text'), /Resume · 3\/18/)
  assert.equal(await page.locator('body').getAttribute('data-motion'), 'off')
  await click('#begin')
  await waitForText('#count', '03')
  await waitForText('#early', '18')
  await snap('resume')
  console.log(kind, 'trusted browser gestures, glove save, turns and reload passed')
  if (!full) return
  // Gate 2 survived the rescue. Gates 7 and 18 were out on reload.
  // Keep the first gate in place until the final trip to the station.
  let count = 3
  for (const [zone, order] of [
    [0, [2, 3, 4, 5]],
    [1, [7, 8, 9, 10, 11]],
    [2, [12, 13, 14, 15, 16]],
    [0, [0]]
  ]) {
    await camera(zone)
    for (const i of order) {
      await lift(i)
      await waitForText('#count', num(++count))
    }
    console.log(count, 'gates out')
  }
  await click('#rack')
  await click('#live')
  await waitForText('#direction', 'Push the gold starter')
  const first = t.tiles[0]
  const [x, y] = view.project(first.x, 1, first.z)
  await point('Start', x, y)
  await point('End')
  await page.locator('body.broadcasting').waitFor()
  await page.waitForFunction(() => document.getElementById('air-count').textContent === '328', null, {
    timeout: 42000
  })
  await snap('all-on-air')
  await page.locator('#modal[data-panel=end]').waitFor({ timeout: 22000 })
  assert.deepEqual(await page.locator('.tally-card dd').allTextContents(), ['328', '18', '1'])
  await snap('win')
  await click('[data-act="again"]')
  await waitForText('#count', '00')
  await waitForText('#early', '0')
  console.log(kind, 'full broadcast with a recovery, replay and reduced motion passed')
}

try {
  const requested = page.waitForResponse((r) => r.url().endsWith('/play/studio.wasm'))
  await page.goto(new URL('play/', base).href)
  const r = await requested
  assert.equal(r.status(), 200)
  assert.match(r.headers()['content-type'], /application\/wasm/)
  const bytes = await r.body()
  assert.equal(digest(bytes), digest(await readFile('public/play/studio.wasm')))
  await page.locator('#begin').waitFor({ timeout: 18000 })
  assert.equal(await page.evaluate(() => typeof window.q), 'undefined')
  if (process.env.TRACE_HAND) {
    page.on('console', (m) => {
      if (m.text().startsWith('hand ')) console.log(m.text())
    })
    await page.evaluate(() => {
      for (const k of [
        'pointerdown',
        'pointerup',
        'pointermove',
        'pointercancel',
        'gotpointercapture',
        'lostpointercapture',
        'mousedown',
        'mouseup',
        'contextmenu',
        'resize',
        'blur'
      ]) {
        window.addEventListener(
          k,
          (e) => {
            if (k === 'pointermove' && e.buttons === window.buttons) return
            window.buttons = e.buttons
            console.log(
              'hand ' +
                [
                  k,
                  e.target.id,
                  e.button,
                  e.buttons,
                  e.pointerId,
                  e.pointerType,
                  document.body.className,
                  Math.round(e.clientX),
                  Math.round(e.clientY)
                ].join(' ')
            )
          },
          true
        )
      }
    })
  }
  await snap('title')
  if (kind === 'keys' || kind === 'pad') await playKeys()
  else await playPointer(bytes)
  assert.deepEqual(errors, [])
  console.log(engine, kind, 'WASM SHA-256', digest(bytes))
} catch (e) {
  console.error(errors)
  await snap('error')
  console.error(
    await page.evaluate(() => [
      document.body.dataset.scene,
      ...['direction', 'signal', 'action-hint', 'count', 'report'].map(
        (k) => document.getElementById(k)?.textContent
      )
    ])
  )
  throw e
} finally {
  await b.close()
}
