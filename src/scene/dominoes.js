import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { R, clamp, smooth } from '../studio.js'
import { TAU, PI, v3, random, painted, standard, Workshop, makeHalos } from './workshop.js'

const pips = [
  [[0, 0]],
  [
    [-1, 1],
    [1, -1]
  ],
  [
    [-1, 1],
    [0, 0],
    [1, -1]
  ],
  [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1]
  ],
  [
    [-1, -1],
    [-1, 1],
    [0, 0],
    [1, -1],
    [1, 1]
  ],
  [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1]
  ]
]
function porcelain(top, bottom, kind) {
  return painted(128, 256, (c, w, h) => {
    const red = kind === 1
    const ink = red ? '#fff2c8' : '#221711'
    const rng = random(80 + top)
    const wash = c.createLinearGradient(0, 0, 100, 256)
    const palette = red
      ? ['#fd4c37', '#de2419', '#bb2116']
      : kind === 2
        ? ['#fff287', '#ffc62c', '#c9790a']
        : ['#fff9e6', '#fff2cf', '#f6d9b5']
    palette.forEach((k, i) => wash.addColorStop(i / 2, k))
    c.fillStyle = wash
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 4200; i++) {
      c.fillStyle = rng() > 0.45 ? 'rgba(73,40,0,.056)' : 'rgba(255,240,180,.05)'
      c.fillRect(rng() * w, rng() * h, 1.4, 1.4)
    }
    const draw = (n, cy) => {
      for (const [x, y] of pips[n]) {
        const a = 64 + 31 * x,
          b = cy + 30 * y
        c.beginPath()
        c.arc(a, b + 1.7, 10, 0, TAU)
        c.fillStyle = '#ffffff80'
        c.fill()
        c.beginPath()
        c.arc(a, b, 10, 0, TAU)
        c.fillStyle = red ? '#9e281c' : '#120c0a'
        c.fill()
        c.beginPath()
        c.arc(a, b + 1.2, 8.5, 0, TAU)
        c.fillStyle = ink
        c.fill()
        if (!red) {
          c.beginPath()
          c.arc(a, b - 1.3, 7, 0, PI, true)
          c.fillStyle = '#070505'
          c.fill()
        }
      }
    }
    c.fillStyle = '#ffffffaa'
    c.fillRect(14, 127, 100, 7)
    c.fillStyle = ink
    c.fillRect(14, 125, 100, 6)
    if (kind === 2) {
      c.fillStyle = '#682e0e'
      for (let y of [62, 194]) {
        c.beginPath()
        c.moveTo(39, y - 30)
        c.lineTo(93, y)
        c.lineTo(39, y + 30)
        c.closePath()
        c.fill()
      }
    } else {
      draw(top, 64)
      draw(bottom, 192)
    }
  })
}
const faceVariants = [
  [0, 3, 0],
  [4, 1, 0],
  [2, 4, 0],
  [1, 5, 0],
  [3, 2, 0],
  [2, 0, 1],
  [4, 1, 1],
  [0, 0, 2]
]
function tileShape() {
  // The reading faces carry recessed pips. All four narrow faces
  // sample a strip of unprinted glaze from the same atlas.
  const geo = new RoundedBoxGeometry(1.04, 1.95, 0.325, 2, 0.105)
  const { uv } = geo.attributes,
    n = (uv.count * 4) / 6
  for (let i = 0; i < n; i++) uv.setXY(i, 0.035 + uv.getX(i) * 0.018, 0.025 + uv.getY(i) * 0.95)
  geo.translate(0, 0.975, 0)
  return geo
}
const obj = new T.Object3D(),
  white = new T.Color(0xfff3cc),
  dim = new T.Color(0x443023)
function direction(tile, tiles) {
  const a = tiles[tile.prev] || tile,
    b = tiles[tile.next] || tile
  return Math.atan2(b.x - a.x, b.z - a.z)
}

function stripe() {
  return painted(256, 96, (c, w, h) => {
    c.fillStyle = '#ff4515'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff5d9'
    for (let i = -80; i < w; i += 84) {
      c.beginPath()
      c.moveTo(i, h)
      c.lineTo(i + 57, 0)
      c.lineTo(i + 96, 0)
      c.lineTo(i + 39, h)
      c.closePath()
      c.fill()
    }
    c.strokeStyle = '#ffdd86'
    c.lineWidth = 6
    c.strokeRect(2, 2, w - 4, h - 4)
    for (let x of [12, 244])
      for (let y of [12, 84]) {
        c.fillStyle = '#794217'
        c.beginPath()
        c.arc(x, y, 6, 0, TAU)
        c.fill()
        c.fillStyle = '#ffda67'
        c.beginPath()
        c.arc(x + 1, y - 1, 4, 0, TAU)
        c.fill()
      }
  })
}

function makeGates(scene, table, bench) {
  const strip = stripe()
  const plaque = standard(0xffffff, 0.31, 0.17, {
    map: strip,
    emissive: 0xff6714,
    emissiveIntensity: 0.28,
    emissiveMap: strip
  })
  const groups = []
  for (const g of table.gates) {
    const ang = Math.atan2(g.b.x - g.a.x, g.b.z - g.a.z)
    const group = new T.Group()
    const b = new Workshop(group)
    for (const side of [-1, 1]) {
      b.round(side * 0.68, 0.49, 0, 0.19, 0.96, 0.32, 0xff5412, 'enamel')
      b.round(side * 0.68, 0.105, 0, 0.32, 0.2, 0.42, 0xe3420d)
      b.cyl(side * 0.43, 1.83, 0, 0.115, 0.87, 0xfca445, 'shine')
      b.ball(side * 0.43, 2.265, 0, 0.135, 0xffc35d, 'shine')
      b.box(side * 0.43, 1.46, 0, 0.26, 0.11, 0.33, 0x863414, 'iron')
      b.round(0, 1.085, side * 0.166, 1.954, 0.77, 0.056, 0xce3e19)
      const face = new T.Mesh(new T.PlaneGeometry(1.875, 0.695), plaque)
      face.position.set(0, 1.085, side * 0.2)
      face.rotation.y = side < 0 ? PI : 0
      group.add(face)
    }
    b.round(0, 1.085, 0, 2.02, 0.83, 0.34, 0xd34b14)
    b.cyl(0, 2.265, 0, 0.145, 0.89, 0xffb747, 'shine', 0, PI * 0.5)
    b.round(0, 2.26, 0, 0.49, 0.18, 0.2, 0xff6a16)
    if (g.shape !== 0) b.round(Math.sign(g.shape) * 0.245, 0.38, 0, 0.92, 0.17, 0.26, 0xff9f12)
    b.finish()
    group.position.set(g.x, 0, g.z)
    // Face the camera a little, as a real striped crossboard would.
    group.rotation.y = g.i === 0 ? -0.86 : ang + (Math.abs(Math.sin(ang)) > 0.65 ? -0.48 : 0)
    group.userData.base = group.rotation.y
    scene.add(group)
    groups.push(group)
    bench.ao(g.x, g.z, 3.2, 1.95, 0.016, ang)
    bench.round(g.x, 0.065, g.z, 2.11, 0.12, 0.47, 0x212b29, 'iron', ang)
    for (const side of [-1, 1]) {
      const x = g.x + Math.cos(ang) * side * 0.94,
        z = g.z - Math.sin(ang) * side * 0.94
      bench.round(x, 0.15, z, 0.24, 0.23, 0.42, 0xc0823b, 'iron', ang)
      bench.cyl(x, 0.27, z, 0.112, 0.05, 0xffd682, 'bulbs')
    }
  }
  return groups
}

export class Dominoes {
  constructor(scene, table, bench) {
    this.table = table
    this.geo = tileShape()
    this.batches = faceVariants.map(([a, b, c]) => {
      const skin = porcelain(a, b, c)
      const mat = standard(0xffffff, 0.265, c === 2 ? 0.61 : 0.065, { map: skin })
      return { mat, tiles: [], mesh: null }
    })
    const rng = random(461)
    this.bulbs = new T.InstancedMesh(
      new T.SphereGeometry(0.127, 7, 5),
      new T.MeshBasicMaterial({ toneMapped: false }),
      table.tiles.length
    )
    const glow = []
    this.list = table.tiles.map((t) => {
      const ang = direction(t, table.tiles)
      const type = t.i === 0 ? 7 : t.i % 6 === 2 || t.i % 17 === 5 ? 5 + (t.i % 2) : Math.floor(rng() * 5)
      const batch = this.batches[type]
      const item = { t, ang, ix: batch.tiles.length, batch, old: 0 }
      batch.tiles.push(item)
      const x = t.x,
        z = t.z
      bench.ao(x, z, 2.05, 1.58, 0.024, ang)
      const p = table.tiles[t.prev]
      if (p) {
        const delta = v3(t.x - p.x, 0, t.z - p.z),
          len = delta.length(),
          dir = Math.atan2(delta.x, delta.z)
        const cx = (p.x + t.x) / 2,
          cz = (p.z + t.z) / 2
        for (const offset of [-0.73, 0.73]) {
          bench.box(
            cx + Math.cos(dir) * offset,
            0.021,
            cz - Math.sin(dir) * offset,
            0.044,
            0.04,
            len + 0.095,
            0xac7836,
            'iron',
            dir
          )
        }
      }
      const side = Math.cos(ang) > 0.0 ? -1 : 1
      const lx = x + Math.cos(ang) * side * 0.623,
        lz = z - Math.sin(ang) * side * 0.623
      obj.position.set(lx, 0.063, lz)
      obj.scale.set(1, 0.47, 1)
      obj.rotation.set(0, 0, 0)
      obj.updateMatrix()
      this.bulbs.setMatrixAt(t.i, obj.matrix)
      this.bulbs.setColorAt(t.i, dim)
      glow.push([lx, 0.105, lz, 2.22, 0xffb43f, 0])
      return item
    })
    this.glow = makeHalos(glow)
    scene.add(this.glow, this.bulbs)
    for (const batch of this.batches) {
      batch.mesh = new T.InstancedMesh(this.geo, batch.mat, batch.tiles.length)
      batch.mesh.castShadow = batch.mesh.receiveShadow = true
      batch.mesh.frustumCulled = false
      scene.add(batch.mesh)
    }
    this.handles = makeGates(scene, table, bench)
    this.reset()
  }
  reset() {
    this.flying = false
    this.lastMask = -1
    this.dirty = true
    this.active = new Set()
    for (const slot of this.list) slot.old = -1
    for (const g of this.handles) g.userData.fly = 0
  }
  fly(i) {
    this.handles[i].userData.fly = 1
  }
  draw(dt, time, reduce) {
    const { table } = this,
      s = table.s
    const rewind = table.phase === R.REBUILD ? smooth(table.elapsed / 0.585) : 0
    const change = table.phase !== this.phase
    this.phase = table.phase
    const mask = s[R.MASK]
    const bulbsDirty = mask !== this.lastMask || this.dirty || change
    this.lastMask = mask
    const glow = this.glow.geometry.getAttribute('tint')
    let update = bulbsDirty
    const clipY = s[R.WRIST_Y] / 1000
    for (const it of this.list) {
      const { t, ang, batch, ix } = it
      const age = t.fall ? table.clock - t.fall : -1
      const struck = s[R.LEAN] === t.i
      const lean = struck ? s[R.LEAN_SIDE] * Math.min(1, s[R.STRESS] / 60) * 0.367 : 0
      if (it.old === age && !bulbsDirty && age < 0 && it.lean === lean) continue
      if (age > 36 && it.old > 36 && this.phase !== R.REBUILD && !change) continue
      if (age >= 0 || it.old !== age || this.dirty || it.lean !== lean) {
        it.lean = lean
        const progress = age < 0 ? 0 : Math.min(1, age / (table.phase === R.BROADCAST ? 13 : 19))
        // Tip about the leading bottom corner. A block lands against
        // its neighbour instead of sinking through the table.
        const side = struck
          ? s[R.LEAN_SIDE]
          : t.from >= 0 && (t.from === t.next || t.from === t.fork)
            ? -1
            : 1
        const arc = smooth(progress)
        const angle =
          (1 - rewind) *
          (lean * (1 - arc) +
            side * (arc * 1.31 + (progress > 0.76 ? 0.035 * Math.sin(((progress - 0.76) * TAU) / 0.24) : 0)))
        obj.rotation.set(angle, ang + 0.067, 0, 'YXZ')
        obj.position.set(t.x, 0.036 + Math.abs(Math.sin(angle)) * 0.162, t.z)
        obj.scale.set(1, 1, 1)
        obj.updateMatrix()
        batch.mesh.setMatrixAt(ix, obj.matrix)
        batch.needs = true
        if (age >= 0 && age < 19 && it.old < 0) this.active.add(t.i)
      }
      if (age >= 0 || bulbsDirty) {
        const lit = age >= 0 || t.run > 55
        this.bulbs.setColorAt(t.i, age >= 0 ? white : lit ? new T.Color(0xffb745) : dim)
        glow.setW(t.i, age >= 0 ? (1 - rewind) * (0.72 + 1.12 * Math.exp(-age * 0.071)) : lit ? 0.25 : 0)
        update = true
      }
      it.old = age
    }
    if (update) {
      glow.needsUpdate = true
      this.bulbs.instanceColor.needsUpdate = true
    }
    for (const batch of this.batches) {
      if (batch.needs) {
        batch.mesh.instanceMatrix.needsUpdate = true
        batch.needs = false
      }
    }
    this.flying = false
    for (const g of table.gates) {
      const group = this.handles[g.i],
        u = group.userData,
        held = table.grip?.i === g.i
      u.fly = Math.max(0, u.fly - dt * 2.75)
      if (u.fly > 0) this.flying = true
      const back = g.passed && rewind > 0
      group.visible = !g.open || !!back || u.fly > 0
      if (!group.visible) continue
      const lift = held
        ? Math.max(0, clipY * 3.75)
        : back
          ? (1 - rewind) * 3.4
          : u.fly
            ? 3.85 + 2.2 * (1 - u.fly)
            : 0
      const turn = held ? s[R.WRIST_X] / 1000 : 0
      group.position.set(g.x + turn * 1.42, lift, g.z)
      group.rotation.y = u.base + turn * 2.2
      group.scale.setScalar(u.fly ? (reduce ? 0.001 : smooth(u.fly)) : 1)
    }
    this.dirty = false
  }
}
