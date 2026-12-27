import * as T from 'three'
import { mix, smooth, clamp, R } from '../studio.js'
import { v3, PI } from './workshop.js'
const radians = PI / 180

// A single film gate. The long axis of each district turns up the
// screen on phones. All guides and hit tests use the projected anchors.
export class Camera {
  constructor() {
    this.eye = new T.PerspectiveCamera(28, 1, 0.5, 240)
    this.ground = new T.Plane(v3(0, 1, 0), -1.42)
    this.ray = new T.Raycaster()
    this.pos = v3()
    this.zone = 0
    this.pan = 0
    this.pose = 'play'
    this.point = v3()
    this.target = v3()
    this.looking = v3()
    this.scale = 1
    this.ready = false
  }
  resize(w, h) {
    this.w = w
    this.h = h
    this.portrait = w / h < 0.89
    this.eye.aspect = w / h
    this.eye.updateProjectionMatrix()
    this.short = h < 525 || (h <= 610 && !this.portrait)
    this.fit = null
    this.ready = false
  }
  project(x, y, z) {
    const a = this.pos.set(x, y, z).project(this.eye)
    return [((a.x + 1) * this.w) / 2, ((1 - a.y) * this.h) / 2, a.z]
  }
  pick(x, y, height = 1.42) {
    this.ground.constant = -height
    this.ray.setFromCamera({ x: (2 * x) / this.w - 1, y: 1 - (2 * y) / this.h }, this.eye)
    return this.ray.ray.intersectPlane(this.ground, this.point) || this.point
  }
  home(zone, now = false) {
    if (zone !== this.zone) {
      this.zone = zone
      this.start = this.pan
      this.panT = 0
    }
    if (now) {
      this.panT = 1
      this.pan = zone
    }
  }
  limits(top, bottom, side) {
    this.inset = { top, bottom, side }
    this.fit = null
  }
  // Project each gate twice, once above its handle and once on the
  // open slot. Use the same crop for all three cameras so switching
  // districts never changes the apparent scale of the tool.
  crop(table) {
    const { w, h, portrait, short } = this
    const vertical = portrait && !short
    const { top, bottom, side } = this.inset || {
      top: short ? 42 : vertical ? 87 : 65,
      bottom: short ? 71 : vertical ? 143 : 117,
      side: 0
    }
    const padding = short ? 16 : 20
    const gap = h <= 525 ? 13 : w < 630 ? 16 : 20
    const hint = short ? (w < 600 ? 51 : 35) : vertical ? (w < 450 ? 62 : 45) : 50
    const left = padding + side,
      right = w - padding - side
    const a = top + padding + gap,
      b = h - bottom - hint - padding
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0
    for (const g of table.gates) {
      const u = g.x + (this.pan - g.zone) * 36
      for (const height of [0.18, 2.31]) {
        const [x, y] = this.project(u, height, g.z)
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
    }
    const zoom = clamp(Math.min((right - left) / (x1 - x0), (b - a) / (y1 - y0)), 0.49, 1.01)
    const x = (left + right - w) / 2 - (x0 + x1 - w) * 0.5 * zoom
    const y = (a + b - h) / 2 - (y0 + y1 - h) * 0.5 * zoom
    return { x, y, zoom }
  }
  // Fit the boundary of the board between the two hardware strips.
  aim(x, y, z, az, el, distance, fov, offset = 0) {
    const a = az * radians,
      e = el * radians,
      d = distance
    this.target.set(x + d * Math.cos(e) * Math.sin(a), y + d * Math.sin(e), z + d * Math.cos(e) * Math.cos(a))
    this.looking.set(x, y, z)
    this.fov = fov
    this.offset = offset
  }
  compose(table, t, dt, mode, reduced) {
    const aspect = this.w / this.h
    const wide = aspect >= 1
    const actual = table.phase === R.BROADCAST || table.phase === R.WRAP
    const kind =
      mode === 'title' ? 'title' : mode === 'beauty' ? 'beauty' : actual && !reduced ? 'live' : 'play'
    const immediate = this.pose !== kind || !this.ready || reduced
    this.pose = kind
    if (this.panT < 1) {
      this.panT = reduced ? 1 : Math.min(1, this.panT + dt * (table.phase === R.ACCIDENT ? 4.8 : 1.92))
      this.pan = mix(this.start, this.zone, smooth(this.panT))
    }
    if (kind === 'title' || kind === 'beauty') {
      const wave = reduced ? 0 : Math.sin(t * 0.19)
      if (this.zone === 0)
        this.aim(
          wide ? -13.08 : -11.06,
          wide ? 1.54 : 1.26,
          6.32,
          -16 + wave * 4,
          wide ? 12.21 : 15,
          wide ? 8.72 : 14.31,
          wide ? 37 : 45,
          wide ? 0.01 : -0.192
        )
      else if (this.zone === 1)
        this.aim(
          wide ? 36 : 39.4,
          wide ? 0.91 : 2.74,
          wide ? -3.138 : -1.5,
          -31 + wave * 4,
          21,
          19.41,
          wide ? 35 : 44,
          wide ? 0 : -0.103
        )
      else
        this.aim(
          wide ? 66.08 : 71.4,
          2.41,
          1.75,
          -13.25 + wave * 4,
          13.85,
          wide ? 17.52 : 20.3,
          wide ? 41 : 53,
          wide ? 0 : -0.14
        )
    } else if (kind === 'live') {
      // A camera follows the main child, while the side camera cuts
      // to the ferry. Storage order is not wave order at the junction.
      if (!this.line) {
        this.line = []
        let a = table.tiles[0]
        while (a) {
          this.line.push(a)
          a = table.tiles[a.next]
        }
      }
      const s = table.elapsed,
        track = this.line
      const focus = clamp((s + 0.097) * 20, 0, track.length - 1)
      const a = track[Math.floor(focus)],
        b = track[Math.ceil(focus)]
      const x = mix(a.x, b.x, focus % 1),
        z = mix(a.z, b.z, focus % 1)
      const scale = wide ? 1 : 1.34
      let shot = 0
      if (s < 1.57) {
        this.aim(x, 1.045, z, -42 + s * 6, 14 + s * 3, 9.72 * scale, 39)
      } else if (s < 3.74) {
        shot = 1
        this.aim(x * 0.67, 1.32, 1.12, -12 + (s - 1.57) * 9, 31, 23.25 * scale, 41)
      } else if (s < 5.72) {
        shot = 2
        this.aim(x, 1.14, z, 144, 46, 11.92 * scale, 42)
      } else if (s < 7.15) {
        shot = 3
        this.aim(30 + (s - 5.72) * 4, 1.142, -2.178, -13 + (s - 5.72) * 11, 38, 24.47 * scale, 43)
      } else if (s < 7.97) {
        shot = 4
        this.aim(33.233 + (s - 7.15) * 7, 1.13, 3.97, -31, 15.7, 13.964 * scale, 40)
      } else if (s < 9.46) {
        shot = 5
        this.aim(x, 1.38, z, -39 + (s - 7.97) * 15, 25, 14.43 * scale, 42)
      } else if (s < 11.24) {
        shot = 6
        this.aim(
          Math.min(82, x),
          1.61,
          6.097,
          -37 + (s - 9.46) * 17,
          14.38 + (s - 9.46) * 3,
          15.6 * scale,
          39
        )
      } else if (s < 13.22) {
        shot = 7
        this.aim(x, 1.16, z, 24, 47, 21.68 * scale, 40)
      } else {
        shot = 8
        const u = s - 13.22
        this.aim(
          69.52 + u * 0.91,
          2.839,
          -4.1,
          -12 + u * 4,
          22 + u * 0.84,
          (33.2 + u * 1.673) * (wide ? 1 : 1.54),
          39
        )
      }
      if (this.shot !== shot) {
        this.ready = false
        this.shot = shot
      }
    } else {
      const vertical = this.portrait
      const boardWidth = vertical ? 21.3 : 39.3
      const boardHeight = vertical ? 35.5 : 24.4
      const viewH = Math.max(boardHeight, boardWidth / aspect)
      const fov = 20
      const yaw = vertical ? 85 : this.short ? 9 : 13.25
      const pitch = vertical ? 52 : this.short ? 43 : 49
      const distance = (viewH * 0.5) / Math.tan(fov * radians * 0.5)
      this.aim(this.pan * 36, 1, 0, yaw, pitch, distance, fov)
    }
    const n = immediate || !this.ready || kind !== 'live' ? 1 : 1 - Math.exp(-dt * 9)
    this.eye.position.lerp(this.target, n)
    if (!this.center) this.center = v3()
    this.center.lerp(this.looking, n)
    this.eye.lookAt(this.center)
    this.eye.fov = this.fov
    this.eye.updateMatrixWorld()
    if (kind === 'play' && !this.fit) {
      this.eye.zoom = 1
      this.eye.setViewOffset(this.w, this.h, 0, 0, this.w, this.h)
      this.fit = this.crop(table)
    }
    const fit = kind === 'play' ? this.fit : null
    this.eye.zoom = fit?.zoom || 1
    this.eye.setViewOffset(this.w, this.h, -(fit?.x || 0), -(fit?.y || this.offset * this.h), this.w, this.h)
    this.ready = true
    this.scale =
      (this.eye.zoom * this.h) /
      (2 * Math.tan((this.fov * radians) / 2) * this.eye.position.distanceTo(this.center))
    return this.center.x
  }
}
