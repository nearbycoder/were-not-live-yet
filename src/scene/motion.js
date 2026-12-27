import * as T from 'three'
import { Workshop, baseColours, random, PI, TAU, v3, painted } from './workshop.js'
import { lettering, loco, steamer, person } from './landmarks.js'
import { smooth, R, clamp } from '../studio.js'
const { ink, green, red, cream, brass } = baseColours

function part(parent, x, y, z, fn) {
  const group = new T.Group(),
    b = new Workshop(group)
  group.position.set(x, y, z)
  fn(b)
  b.finish()
  parent.add(group)
  return group
}

function newsCamera(b, x, z, angle) {
  // Three geared feet with red casters and a telescoping column.
  for (let i = 0; i < 3; i++) {
    const a = angle + (TAU * i) / 3
    const px = x + 0.626 * Math.sin(a),
      pz = z + 0.626 * Math.cos(a)
    b.line(v3(x, 1.1, z), v3(px, 0.143, pz), 0.083, ink, 'iron')
    b.line(v3(x, 0.552, z), v3(px, 0.143, pz), 0.04, brass)
    b.ball(px, 0.118, pz, 0.204, 0x45241a)
  }
  b.cyl(x, 0.946, z, 0.141, 1.114, ink, 'iron')
  b.cyl(x, 1.364, z, 0.333, 0.186, brass, 'iron')
  b.cyl(x, 1.483, z, 0.591, 0.177, 0x203638, 'iron')
  b.ao(x, z, 2.1, 2.1)
  b.round(x, 1.95, z, 0.984, 0.863, 1.482, 0x233e45, 'enamel', angle)
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  const at = (i, j, y) => v3(x + i * dz + j * dx, y, z + j * dz - i * dx)
  for (const n of [-1, 1]) {
    const v = at(0.495 * n, 0, 1.921)
    b.box(v.x, v.y, v.z, 0.048, 0.515, 0.918, 0xd2b385, 'enamel', angle)
    const p = at(0.528 * n, 0, 1.937)
    b.sign(
      p.x,
      p.y,
      p.z,
      0.679,
      0.435,
      lettering('18', '#a52b21', '#ffffc9', 204, 129),
      angle + (n * PI) / 2,
      0,
      true
    )
    const k = at(0.423 * n, 0.831, 1.7)
    b.line(at(0.378 * n, 0.462, 1.741), k, 0.062, brass)
    b.line(k, at(0.583 * n, 1.391, 1.48), 0.092, ink)
  }
  b.line(at(0, -0.635, 1.97), at(0, -1.075, 1.97), 0.667, ink)
  b.line(at(0, -1.075, 1.97), at(0, -1.155, 1.97), 0.715, brass)
  b.line(at(0, -1.155, 1.97), at(0, -1.208, 1.97), 0.589, 0x153037, 'shine')
  b.line(at(0, 0.681, 2.108), at(0, 1.015, 2.108), 0.489, ink, 'iron', true)
  const p = at(0, 1.023, 2.1)
  b.sign(p.x, p.y, p.z, 0.381, 0.262, lettering('18', '#2c4840', '#7bd68e', 180, 108), angle, 0, true)
  b.round(x, 2.382, z, 0.531, 0.203, 0.293, 0x411515, 'iron', angle)
  const tally = at(0, 0.151, 2.401)
  b.pane(tally.x, tally.y, tally.z, 0.353, 0.099, 0.117, 0x932b15, 0xff4618, 2.41)
  b.line(at(0.233, 0.198, 2.421), at(0.233, 0.11, 2.68), 0.071, ink)
  b.line(at(0.233, 0.11, 2.68), at(0.233, -0.35, 2.68), 0.129, 0x3e3933)
  for (let i = 0; i < 24; i++) {
    const t = (TAU * i) / 24,
      v = (TAU * (i + 1)) / 24
    b.line(
      at(1.16 + 0.93 * Math.cos(t), 0.153 + 0.381 * Math.sin(t), 0.043),
      at(1.16 + 0.93 * Math.cos(v), 0.153 + 0.381 * Math.sin(v), 0.043),
      0.056,
      0x191916
    )
  }
  b.line(at(0.24, 0.358, 1.587), at(0.24, 0.133, 0.038), 0.039, 0x171712)
}

function crew(scene, b, x, z, angle, uniform) {
  newsCamera(b, x, z, angle)
  const op = part(scene, x + 0.758, 0, z + 0.737, (prop) => {
    person(prop, 0, 0, 1.885, uniform, true, 1)
    for (const k of [-1, 1]) prop.cyl(0.283 * k, 1.651, 0, 0.298, 0.136, ink, 'iron', 0, PI / 2)
    prop.round(0, 1.99, 0, 0.597, 0.092, 0.163, ink, 'iron')
    prop.box(0, 1.027, -0.245, 0.519, 0.328, 0.018, cream)
    prop.sign(0, 1.027, -0.267, 0.51, 0.299, lettering('CREW', '#e8c595', '#17292d', 200, 86), PI)
  })
  op.rotation.y = angle + PI - 0.35
  return op
}
function searchLight(scene) {
  const texture = painted(256, 128, (c, w, h) => {
    for (let j = 0; j < w; j++) {
      const half = 4 + (60 * j) / w
      const g = c.createLinearGradient(0, 64 - half, 0, 64 + half)
      g.addColorStop(0, '#ffc49000')
      g.addColorStop(0.5, '#ffedc8')
      g.addColorStop(1, '#ffbf8c00')
      c.globalAlpha = 0.196 * Math.pow(1 - j / w, 1.21)
      c.fillStyle = g
      c.fillRect(j, 64 - half, 1, 2 * half)
    }
  })
  const beam = new T.Mesh(
    new T.PlaneGeometry(13, 4.25).translate(6.5, 0, 0).rotateX(-PI * 0.5),
    new T.MeshBasicMaterial({
      map: texture,
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  )
  beam.position.set(42.206, 4.31, -2.36)
  beam.renderOrder = 3
  scene.add(beam)
  return beam
}

export class Motion {
  constructor(scene, b, table) {
    this.table = table
    this.train = part(scene, 0, 0, 3.514, (prop) => {
      for (let i = 0; i < 3; i++) {
        const x = 4.4 - i * 4.48
        loco(prop, x, 0, i === 0)
        prop.ao(x, 0, 6, 2.7, 0.212)
      }
    })
    this.boat = part(scene, 36.58, 0, 0.646, (prop) => steamer(prop, 0, 0))
    this.clock = part(scene, -6.8, 4.196, -1.946, (prop) => {
      prop.box(0, 0.233, 0, 0.031, 0.87, 0.018, red)
      prop.coin(0, 0, 0, 0.145, 0.044, brass, 'shine', PI / 2)
    })
    this.crew = [
      crew(scene, b, 5.078, 10.01, 0.36, red),
      crew(scene, b, 26.56, 9.39, -0.571, green),
      crew(scene, b, 84.58, 9.687, 0.52, 0xcc6827)
    ]
    this.beam = searchLight(scene)
    const rng = random(199)
    this.flecks = Array.from({ length: 195 }, () => ({
      x: 60 + rng() * 27,
      z: -10 + rng() * 17,
      y: 9 + rng() * 14,
      roll: rng() * 13 + 2,
      theta: rng() * 6.28,
      weight: 0.7 + rng() * 0.95,
      colour: [0xffd35f, 0xe95321, 0xfaffd9, 0x6de4d3][Math.floor(rng() * 4)]
    }))
    this.paper = new T.InstancedMesh(
      new T.PlaneGeometry(0.134, 0.286),
      new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
      this.flecks.length
    )
    this.paper.frustumCulled = false
    this.paper.visible = false
    scene.add(this.paper)
    this.tmp = new T.Object3D()
    this.flecks.forEach((a, i) => this.paper.setColorAt(i, new T.Color(a.colour)))
  }
  draw(time, reduced) {
    const table = this.table,
      t = reduced ? 0 : time
    const alive = table.phase === R.BROADCAST
    // The train sets out only after the first domino on its platform.
    const trip = table.tiles[1].fall
    const since = (table.clock - trip) / 120
    const returning = table.phase === R.REBUILD ? smooth(table.elapsed / 0.525) : 0
    const move = trip && !reduced ? smooth(since / 3.91) * (1 - returning) : 0
    this.train.position.x = move * 3.73 - 2.21
    this.train.position.y = move * (1 - move) * 0.044 * Math.sin(t * 28)
    this.clock.rotation.z = (-Math.floor(t) * TAU) / 60
    this.boat.position.y = Math.sin(t * 2.16) * 0.043
    this.boat.position.z = 0.646 + Math.sin(t * 0.498) * 0.153
    this.boat.rotation.z = Math.sin(t * 1.85) * 0.024
    this.boat.rotation.x = Math.sin(t * 1.472) * 0.077
    this.beam.rotation.set(0, -t * 0.82, 0.142, 'YXZ')
    this.beam.visible = !reduced
    for (const [i, op] of this.crew.entries()) {
      const agitated = table.phase === R.ACCIDENT
      const bounce = agitated ? 0.052 : alive ? 0.063 : 0.0029
      const speed = agitated ? 16 : alive ? 9 : 3.7
      const v = Math.sin(t * speed + i)
      op.position.y = reduced ? 0 : bounce * (1 + v)
      op.rotation.z = reduced ? 0 : Math.sin(t * speed + i + 1.72) * (agitated ? 0.133 : 0.036)
    }
    this.paper.visible = alive && !reduced && table.elapsed > 14.1
    if (!this.paper.visible) return
    const p = table.elapsed - 14.1
    for (const [i, f] of this.flecks.entries()) {
      const obj = this.tmp
      const drift = Math.sin(p * 2.5 + f.theta)
      obj.position.set(
        f.x + drift * 0.71,
        Math.max(0.09, f.y - p * f.weight * 6.21),
        f.z + Math.cos(p * 3.72 + f.theta) * 0.42
      )
      obj.rotation.set(p * f.roll, drift + f.theta, p * 3 + f.theta)
      obj.scale.setScalar(clamp(p * 3.78))
      obj.updateMatrix()
      this.paper.setMatrixAt(i, obj.matrix)
    }
    this.paper.instanceMatrix.needsUpdate = true
  }
}
