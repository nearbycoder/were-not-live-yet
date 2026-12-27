import { logo, stationBrand } from '../src/brand.js'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

// Original closing card. Its still version doubles as 16:9 key art.
// Render the same lettering and camera plate used on the game page.
export async function makeCard(browser, origin, save = false) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  await p.route(origin + '/end-card', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await p.goto(origin + '/end-card')
  await p.setContent(`<!doctype html>
  <html lang="en"><head><base href="${origin}/"><meta charset="utf-8">
  <link rel="stylesheet" href="base.css">
  <style>
    body{width:1280px;height:720px;position:relative;isolation:isolate;overflow:hidden;background:#031c23}
    img,#lens,.grain{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    #lens{background:linear-gradient(90deg,#00161bdd 0%,#01161ceb 20%,#01161ab0 36%,transparent 59%),radial-gradient(ellipse at 67% 54%,transparent 24%,#0012133d 64%,#020e11c4 100%)}
    .brand{font-size:23px}
    section{position:absolute;left:57px;top:115px;width:544px;display:flex;flex-direction:column;align-items:center;gap:35px}
    .wordmark{filter:drop-shadow(0 4px 18px #0009)}
    p{font:600 23px/1.2 'Barlow Condensed';text-transform:uppercase;color:#ffd09a;letter-spacing:.145em;display:flex;align-items:center;gap:14px}
    p::before,p::after{content:'';width:32px;border-top:1px solid #ddb47799}
    .brand{opacity:.9}
    .grain{opacity:.095}
    #flash{position:absolute;inset:0;background:#ffeed5;opacity:0}
  </style></head>
  <body><img src="media/studio.webp" alt=""><div id="lens"></div>
    <section>${stationBrand}${logo('card')}<p>Free to play in your browser</p></section>
    <div class="grain"></div><div id="flash"></div>
  </body></html>`)
  await p.evaluate(async () => {
    await document.querySelector('img').decode()
    await document.fonts.ready
  })
  if (save) {
    await mkdir('public/media', { recursive: true })
    const key = await p.screenshot({ path: 'public/media/cover.png' })
    await sharp(key).resize(1600, 900).jpeg({ quality: 92, mozjpeg: true }).toFile('public/media/cover.jpg')
    await sharp(key).resize(1200, 630).jpeg({ quality: 90, mozjpeg: true }).toFile('public/media/social.jpg')
  }
  return p
}
export function cardFrame(p, k) {
  return p.evaluate((i) => {
    const t = i / 153
    const s = document.querySelector('img')
    s.style.transform = 'scale(' + (1.025 - t * 0.025) + ')'
    document.querySelector('#flash').style.opacity = String(Math.max(0, 0.19 - i / 25))
    document.querySelector('section').style.transform =
      'scale(' + (1 - Math.max(0, 1 - i / 12) ** 3 * 0.044) + ')'
    document.querySelector('p').style.opacity = String(Math.max(0, Math.min(1, (i - 12) / 11)))
    document.body.style.opacity = String(Math.min(1, (154 - i) / 10))
  }, k)
}
