import * as T from 'three'
import { Motion } from './motion.js'
import { Illumination } from './illumination.js'
import { Lens } from './lens.js'
import { Camera } from './camera.js'
import { Workshop, setupLights, makeHalos, random } from './workshop.js'
import { makeTable } from './table.js'
import { river, skyline, station } from './landmarks.js'
import { Dominoes } from './dominoes.js'
import { R, clamp } from '../studio.js'

export class Stage {
  constructor(canvas, table) {
    this.table = table
    const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 810
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    }))
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.107
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    this.view = new Camera()
    this.lens = new Lens(renderer, mobile)
    const scene = (this.scene = new T.Scene())
    scene.background = new T.Color(0x102329)
    scene.fog = new T.Fog(0x153540, 30, 60)
    this.sun = setupLights(renderer, scene, mobile)
    const b = new Workshop(scene)
    this.water = makeTable(scene, b)
    station(b)
    river(b)
    skyline(b)
    this.pieces = new Dominoes(scene, table, b)
    this.motion = new Motion(scene, b, table)
    this.illumination = new Illumination(scene, table, b.lamps)
    b.finish()
    const rng = random()
    this.dust = makeHalos(
      Array.from({ length: 350 }, () => [
        rng() * 101 - 15,
        rng() * 10 + 0.8,
        rng() * 24 - 12,
        0.045 + rng() * 0.096,
        0xffcc92,
        0.46
      ])
    )
    scene.add(this.dust)
    this.dprMax = mobile ? 1.65 : 1.85
    this.budget = mobile ? 1450000 : 3200000
    this.scale = 1
    this.sampleTime = this.slowTime = 0
    this.resize(innerWidth, innerHeight)
  }
  resize(w, h) {
    this.view.resize(w, h)
    this.fitPixels(w, h)
  }
  fitPixels(w, h) {
    const ratio = Math.min(devicePixelRatio, this.dprMax, Math.sqrt(this.budget / (w * h)))
    this.renderer.setPixelRatio(ratio * this.scale)
    this.renderer.setSize(w, h, false)
    this.renderer.shadowMap.needsUpdate = true
  }
  // A slow GPU may render the scenery at lower resolution. Camera,
  // overlay, hit testing and the 120 Hz simulation stay in the original
  // coordinate system. Don't oscillate during a difficult lift.
  observeFrame(dt) {
    if (this.scale <= 0.68 || dt <= 0 || dt >= 0.1) return
    this.sampleTime += dt
    if (dt > 0.036) this.slowTime += dt
    if (this.sampleTime < 2.4) return
    if (this.slowTime > this.sampleTime * 0.68) {
      this.scale = this.scale === 1 ? 0.83 : 0.68
      this.fitPixels(this.view.w, this.view.h)
    }
    this.sampleTime = this.slowTime = 0
  }
  draw(dt, time, mode, reduce = false) {
    const { view, table, scene, renderer, pieces } = this
    const x = view.compose(table, time, dt, mode, reduce)
    if (!reduce) {
      this.dust.position.y = Math.sin(time * 0.27) * 0.39
      this.dust.position.x = Math.sin(time * 0.13) * 0.98
    }
    const d = view.eye.position.distanceTo(view.center)
    scene.fog.near = d + (view.pose === 'play' ? 4 : -1.465)
    scene.fog.far = d + (view.pose === 'play' ? 32 : 24)
    if (this.x == null || Math.abs(this.x - x) > 1.452) {
      this.x = x
      this.sun(x)
      renderer.shadowMap.needsUpdate = true
    }
    if (
      pieces.flying ||
      this.mask !== table.s[R.MASK] ||
      table.grip ||
      table.s[R.DOWN] > 0 ||
      this.phase !== table.phase
    ) {
      renderer.shadowMap.needsUpdate = true
      this.mask = table.s[R.MASK]
      this.phase = table.phase
    }
    this.water.time.value = reduce ? 0 : time
    this.water.strength.value = clamp(table.s[R.DOWN] / 110)
    pieces.draw(dt, time, reduce)
    this.illumination.draw()
    this.motion.draw(time, reduce)
    this.lens.draw(scene, view)
  }
}
