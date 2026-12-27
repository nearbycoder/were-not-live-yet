// Frame grabs from the master plus a full-width shot of the river wrist turn.
import { chromium } from 'playwright'
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const origin = process.env.LAB_URL || 'http://127.0.0.1:48419'
const { hash } = JSON.parse(await readFile('.work/film/timing.json', 'utf-8'))
const b = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {})
})
async function photo(name, source) {
  const im = sharp(source)
  const { width, height } = await im.metadata()
  assert.equal(width, 1920)
  assert.equal(height, 1080)
  const output = await im.jpeg({ quality: 90, mozjpeg: true }).toFile('public/media/' + name + '.jpg')
  console.log(name, output.width, output.height, output.size)
}
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  const wasm = page.waitForResponse((r) => r.url().endsWith('studio.wasm'))
  await page.goto(origin + '/play/')
  assert.equal(
    createHash('sha256')
      .update(await (await wasm).body())
      .digest('hex'),
    hash
  )
  await page.waitForFunction(() => window.q)
  await page.evaluate(async () => {
    q.click('#mix')
    q.click('[data-toggle="captions"]')
    q.click('[data-act="close"]')
    await q.start('mouse')
    await q.fill([0, 1, 3, 4, 5, 6])
    await q.grip(7)
    await q.drag(7, 0)
    q.run(0.28)
  })
  await photo('river', await page.screenshot())
} finally {
  await b.close()
}
for (const [name, frame] of Object.entries({
  station: '0279',
  skyline: '0519',
  rescue: '0429',
  poster: '0129',
  'on-air': '1209'
}))
  await photo(name, '.work/film/frames/' + frame + '.jpg')
