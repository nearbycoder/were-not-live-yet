// Exercise real safe-area environment variables, including changes in
// orientation during a rehearsal. Run against a clean site build.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
const base = process.env.SITE_URL || 'http://127.0.0.1:48418/'
const b = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {})
})
const sizes = [
  [390, 844, { top: 50, left: 0, right: 0, bottom: 34 }],
  [844, 390, { top: 0, left: 51, right: 51, bottom: 21 }],
  [375, 812, { top: 44, left: 0, right: 0, bottom: 34 }],
  [812, 375, { top: 0, left: 44, right: 44, bottom: 21 }],
  [568, 320, { top: 0, left: 0, right: 0, bottom: 0 }]
]
const dir = 'test-results/insets/'
await mkdir(dir, { recursive: true })
const issues = []
try {
  const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
  const cdp = await p.context().newCDPSession(p)
  const step = async ([width, height, insets], scene, selectors) => {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets })
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(240)
    const rects = await p.evaluate(
      (list) =>
        [...document.querySelectorAll(list)]
          .filter((e) => e.offsetWidth && e.offsetHeight)
          .map((el) => {
            const { left, right, top, bottom } = el.getBoundingClientRect()
            return { el: el.id || el.textContent.slice(0, 22), left, right, top, bottom }
          }),
      selectors
    )
    await p.screenshot({ path: dir + scene + width + '.jpg', quality: 91 })
    for (const r of rects)
      if (
        r.left + 1 < insets.left ||
        r.right - 1 > width - insets.right ||
        r.top + 1 < insets.top ||
        r.bottom - 1 > height - insets.bottom
      )
        issues.push({ width, scene, ...r })
    for (const [i, r] of rects.entries())
      for (const v of rects.slice(i + 1)) {
        if (
          Math.min(v.right, r.right) > Math.max(v.left, r.left) + 1 &&
          Math.min(v.bottom, r.bottom) > Math.max(v.top, r.top) + 1
        )
          issues.push({ width, scene, overlap: [v.el, r.el] })
      }
  }
  const screens = async (scene, sel) => {
    for (const size of sizes) await step(size, scene, sel)
  }
  await p.goto(base)
  await p.waitForSelector('#row i')
  await screens('site', '.mast button,.mast-links a,.cta a')
  await p.goto(new URL('play/', base).href)
  await p.waitForSelector('#begin')
  await screens('title', '#title button,#home,#systems button')
  await p.tap('#begin')
  await screens('play', '#systems button,#count,#tally,#switcher button,#live,#rack')
  await p.keyboard.down('Enter')
  await p.keyboard.down('ArrowUp')
  await p.waitForFunction(() => document.getElementById('direction').textContent.includes('Release'))
  await p.keyboard.up('ArrowUp')
  await p.keyboard.up('Enter')
  await p.tap('#pause')
  await p.tap('[data-act="title"]')
  await screens('return', '#title button,#home,#systems button')
  assert.deepEqual(issues, [])
  console.log('Player, page and controls fit safe areas across', sizes.length, 'rotations.')
} finally {
  await b.close()
}
