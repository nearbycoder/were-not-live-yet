// Check both sides of the Play link with the actual, rendered call signs.
// Axe is injected by Playwright in this test only.
import assert from 'node:assert/strict'
import axe from 'axe-core'
import { chromium } from 'playwright'

const base = process.env.SITE_URL || 'http://127.0.0.1:48418/'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
const issues = []
async function check(page, state) {
  const failures = await page.evaluate(async () => {
    await document.fonts.ready
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations']
    })
    return result.violations.flatMap(({ id, nodes }) =>
      nodes.map((n) => [id, n.target.join(' '), n.failureSummary])
    )
  })
  for (const f of failures) issues.push([state, ...f])
  console.log(state, failures.length, 'axe violations')
}
async function name(page, selector, wanted) {
  const match = await page.locator(selector).ariaSnapshot()
  assert.match(match, wanted, selector + ' ' + match)
}
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844]
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: 'reduce'
    })
    await page.addInitScript({ content: axe.source })
    await page.goto(base)
    await page.locator('#row i').first().waitFor()
    await name(page, '#ident', /channel 18\s+wntv · local.*check the signal/i)
    await name(page, '.home', /channel 18\s+wntv · local.*back to top/i)
    await check(page, width + ' show')
    await page.click('#ident')
    await check(page, width + ' station card')
    await page.keyboard.press('Escape')
    await page.click('.cta .hard-button')
    await page.locator('#begin').waitFor()
    await name(page, '#tour', /channel 18\s+wntv · local.*next studio camera/i)
    await name(page, '#home', /link "Show page"/)
    await check(page, width + ' title')
    await page.click('#title-help')
    await check(page, width + ' help')
    await page.keyboard.press('Escape')
    await page.click('#begin')
    await page.locator('#topline').waitFor()
    await check(page, width + ' rehearsal')
    await page.click('#pause')
    await check(page, width + ' pause')
    await page.click('[data-act=settings]')
    await check(page, width + ' settings')
    await page.close()
  }
} finally {
  await browser.close()
}
assert.deepEqual(issues, [])
