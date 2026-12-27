import { R } from './registers.js'
export { R }

export const titles = ['Central Station', 'Ferry Reach', 'Beacon Hill']
export const stepTime = 1 / 120
export const pad = (n) => String(n).padStart(2, '0')
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t))
const mm = (x) => Math.round(x * 1000)

// Blood owns this arena. JS reads snapshots and submits actions. No
// replicated physics, track data, gate validation or fallback simulation.
export class Studio {
  static async load(bytes) {
    if (!bytes) {
      const r = await fetch('./studio.wasm')
      if (!r.ok) throw new Error('Could not load the studio (' + r.status + ')')
      bytes = await r.arrayBuffer()
    }
    const { instance } = await WebAssembly.instantiate(bytes)
    return new Studio(instance.exports)
  }
  constructor(exports) {
    this.wasm = exports
    exports.__wasm_call_ctors?.()
    this.ptr = exports.blood_alloc(R.WORDS * 8, 16) >>> 0
    if (!this.ptr) throw new Error('Unable to reserve the playing table')
    this.s = new Int32Array(exports.memory.buffer, this.ptr, R.WORDS)
    this.reset()
  }
  get phase() {
    return this.s[R.PHASE]
  }
  get clock() {
    return this.s[R.TICK]
  }
  get elapsed() {
    return (this.clock - this.s[R.CHANGE]) * stepTime
  }
  get grip() {
    return this.gates[this.s[R.GRIP]]
  }
  get glove() {
    return this.gates[this.s[R.FINGER]]
  }
  get ready() {
    return !!this.s[R.READY]
  }
  get remaining() {
    return this.gates.length - this.s[R.CLEAR]
  }
  get challenge() {
    return !!this.s[R.CHALLENGE]
  }
  get held() {
    return this.s[R.GRIP] !== -1 || this.s[R.FINGER] !== -1
  }
  reset(challenge = false, bench = false) {
    const n = this.wasm.studio_init(this.ptr, R.WORDS, +bench, +challenge)
    if (n < 1 || n !== this.s[R.TILES]) throw new Error('The set did not initialize')
    const s = this.s
    this.tiles = Array.from({ length: n }, (_, i) => {
      const t = 512 + 12 * i
      return {
        i,
        x: s[t + R.TX] / 1000,
        z: s[t + R.TZ] / 1000,
        prev: s[t + R.PARENT],
        next: s[t + R.CHILD],
        fork: s[t + R.FORK],
        barrier: s[t + R.VALVE],
        get group() {
          return s[t + R.GROUP]
        },
        get run() {
          return s[512 + this.group * 12 + R.COUNT]
        },
        get fall() {
          return s[t + R.FALL]
        },
        get from() {
          return s[t + R.FROM]
        }
      }
    })
    this.gates = Array.from({ length: s[R.GATES] }, (_, i) => {
      const g = 64 + i * 24
      return {
        i,
        zone: Math.floor(i / 6),
        x: s[g + R.GX] / 1000,
        z: s[g + R.GZ] / 1000,
        shape: s[g + R.SHAPE],
        a: this.tiles[s[g + R.A]],
        b: this.tiles[s[g + R.B]],
        slack: s[g + R.TOL],
        path: Array.from({ length: s[g + R.SIZE] }, (_, j) => [
          s[g + R.PATH + 2 * j],
          s[g + R.PATH + 2 * j + 1]
        ]),
        get impact() {
          return s[g + R.ETA]
        },
        get open() {
          return s[g + R.OPEN] === 1
        },
        get passed() {
          return s[g + R.TRIPPED]
        }
      }
    })
    return this
  }
  snapshot(arena = this.s) {
    return [R.MASK, R.EARLY, R.SAVES, R.INCIDENTS, R.MAX_LOSS].map((i) => arena[i])
  }
  settledSnapshot() {
    if (this.phase !== R.ACCIDENT && this.phase !== R.REBUILD) return this.snapshot()
    // The same Blood program settles an independent copy of the table.
    // A reload preserves any finger already planted and cannot recall a wave.
    const ptr = this.ptr + R.WORDS * 4
    const next = new Int32Array(this.wasm.memory.buffer, ptr, R.WORDS)
    next.set(this.s)
    for (let i = 0; i < 3800 && next[R.PHASE] !== R.REHEARSAL && next[R.PHASE] !== R.CUT; i++)
      this.wasm.studio_step(ptr, R.WORDS, 0, 0, 0)
    return this.snapshot(next)
  }
  restore(data) {
    if (!Array.isArray(data) || data.length !== 5 || !data.every((x) => Number.isInteger(x) && x === (x | 0)))
      return false
    return !!this.wasm.studio_restore(this.ptr, R.WORDS, ...data)
  }
  pick(x, z, glove = false) {
    return this.wasm.studio_pick(this.ptr, R.WORDS, mm(x), mm(z), +glove)
  }
  press(x, z, glove = false) {
    return this.wasm.studio_touch(this.ptr, R.WORDS, mm(x), mm(z), +glove)
  }
  release() {
    return this.wasm.studio_up(this.ptr, R.WORDS)
  }
  step(x = 0, y = 0, turn = false) {
    return this.wasm.studio_step(this.ptr, R.WORDS, Math.round(x), Math.round(y), +turn)
  }
  cue(action) {
    return this.wasm.studio_cue(this.ptr, R.WORDS, action)
  }
  assist(on) {
    this.wasm.studio_assist(this.ptr, R.WORDS, +on)
  }
  zone(gate) {
    return this.gates.slice(gate * 6, gate * 6 + 6)
  }
  nearestZone(x) {
    return clamp(Math.round(x / 36), 0, 2)
  }
}
