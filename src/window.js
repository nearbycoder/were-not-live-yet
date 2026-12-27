import { clamp, smooth } from './studio.js'
import { random } from './scene/workshop.js'

// Match pinprick lens flares to practical lights in the closing shot.
// Each cluster answers the studio at a slightly different moment.
export class Porches {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.frame = new Image()
    this.frame.src = '../media/window.webp'
    this.lights = []
    this.frame.onload = () => {
      const c = document.createElement('canvas')
      const w = (c.width = this.frame.naturalWidth),
        h = (c.height = this.frame.naturalHeight)
      const context = c.getContext('2d', { willReadFrequently: true })
      context.drawImage(this.frame, 0, 0)
      const image = context.getImageData(0, 0, w, h).data,
        rng = random(20)
      for (let y = Math.round(0.314 * h); y < 0.854 * h; y += 6) {
        for (let x = Math.round(0.139 * w); x < 0.962 * w; x += 9) {
          const j = (y * w + x) * 4
          if (image[j] < 214 || image[j + 1] < 102 || image[j + 2] > 165 || rng() < 0.17) continue
          this.lights.push({ x, y, r: 3 + rng() * 12, delay: rng() * 0.8 + (x / w) * 0.9 })
        }
      }
    }
  }
  draw(t, quiet) {
    const { canvas, ctx: c, frame } = this,
      w = innerWidth,
      h = innerHeight
    if (!frame.naturalWidth) return
    const d = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.floor(w * d) || canvas.height !== Math.floor(h * d)) {
      canvas.width = Math.floor(w * d)
      canvas.height = Math.floor(h * d)
    }
    const a = w / frame.naturalWidth,
      b = h / frame.naturalHeight
    const k = (w < h ? Math.max(a, b * 0.79) : Math.max(a, b)) * (quiet ? 1 : 1 + 0.032 * smooth(t / 12))
    c.setTransform(d, 0, 0, d, 0, 0)
    c.fillStyle = '#061014'
    c.fillRect(0, 0, w, h)
    c.translate((w - frame.naturalWidth * k) * 0.5, (h - frame.naturalHeight * k) * 0.5)
    c.scale(k, k)
    c.globalAlpha = 0.48 + 0.52 * smooth((t - 1.2) / 5)
    c.drawImage(frame, 0, 0)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'lighter'
    for (const p of this.lights) {
      const u = t - p.delay - 1.16
      if (u < 0) continue
      const br = quiet
        ? 0.34 * smooth(u / 2)
        : 0.83 * Math.exp(-Math.abs(u - 0.55) * 2) +
          0.76 * Math.exp(-Math.abs(u - 2.32) * 2.15) +
          0.19 * smooth(u / 3)
      c.globalAlpha = br
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.7)
      g.addColorStop(0, '#ffdea1')
      g.addColorStop(0.16, '#ffb447c1')
      g.addColorStop(1, '#f68e1600')
      c.fillStyle = g
      c.fillRect(p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
}
