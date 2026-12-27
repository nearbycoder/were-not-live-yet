import * as T from 'three'
import { cube, makeHalos, random } from './workshop.js'
import { R, smooth } from '../studio.js'

// A window has a short copper lead to a particular tile. Lighting
// follows the physical wave in either direction and up both arms of
// the fork. An untouched building keeps its normal night lighting.
export class Illumination {
  constructor(scene, table, lamps) {
    this.t = table
    const rng = random(642)
    const mesh = (this.bank = new T.InstancedMesh(
      cube,
      new T.MeshBasicMaterial({ toneMapped: false }),
      lamps.length
    ))
    const parts = (this.parts = [])
    const matrix = new T.Matrix4(),
      lights = []
    const byBuilding = new Map()
    for (const [x, y, z, w, h, d, idle, colour, r = 0] of lamps) {
      const key = Math.round(x * 2) + ':' + Math.round(z * 2)
      let trigger = byBuilding.get(key)
      if (trigger === undefined) {
        let best = Infinity
        for (const t of table.tiles) {
          const dx = x - t.x,
            dz = z - t.z
          if (dx * dx + dz * dz < best) {
            best = dx * dx + dz * dz
            trigger = t.i
          }
        }
        byBuilding.set(key, trigger)
      }
      const i = parts.length
      matrix.makeScale(w, h, d)
      matrix.setPosition(x, y, z)
      mesh.setMatrixAt(i, matrix)
      const off = new T.Color(idle),
        on = new T.Color(colour)
      const halo = r > 0 ? lights.length : -1
      if (halo >= 0) lights.push([x, y, z + 0.08, r, colour, 0])
      parts.push({ trigger, lag: Math.floor(y * 3.56 + rng() * 8), off, on, halo, power: 0 })
      mesh.setColorAt(i, off)
    }
    this.bright = new T.Color()
    this.light = makeHalos(lights)
    scene.add(mesh, this.light)
    this.changed = false
  }
  draw() {
    const { t, bank, parts, bright } = this
    if (t.s[R.DOWN] === 0 && !this.changed) return
    const fade = t.phase === R.REBUILD ? 1 - smooth(t.elapsed / 0.565) : 1
    const tint = this.light.geometry.getAttribute('tint')
    let dirty = false
    for (let n = 0; n < parts.length; n++) {
      const lamp = parts[n]
      const fall = t.tiles[lamp.trigger].fall
      if (!fall && lamp.power === 0) continue
      const age = fall ? t.clock - fall - lamp.lag : -1
      const power = age > 0 ? fade * smooth(age / 19) : 0
      if (power === lamp.power) continue
      lamp.power = power
      bright.copy(lamp.off).lerp(lamp.on, power)
      bank.setColorAt(n, bright)
      if (lamp.halo >= 0) tint.setW(lamp.halo, 0.55 * power)
      dirty = true
    }
    if (dirty) {
      bank.instanceColor.needsUpdate = true
      tint.needsUpdate = true
    }
    this.changed = t.s[R.DOWN] > 0
  }
}
