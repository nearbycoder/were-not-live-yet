import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Studio, R } from '../src/studio.js'
import { Camera } from '../src/scene/camera.js'

const file = process.env.STUDIO_WASM
const bytes = file?.startsWith('https://')
  ? await fetch(file, { cache: 'no-store' }).then((r) => {
      assert.equal(r.status, 200)
      assert.match(r.headers.get('Content-Type'), /application\/wasm/)
      return r.arrayBuffer()
    })
  : await readFile(file || 'public/play/studio.wasm')
const newBoard = () => Studio.load(bytes)
const advance = (t, n = 1, x = 0, y = 0, turn = false) => {
  for (let i = 0; i < n; i++) t.step(x, y, turn)
}
// Input replay, including spring inertia and stops at each corner. No
// setting gate flags, timer registers or taking the save restore path.
function lift(t, i, steps = 34) {
  const g = t.gates[i]
  assert.equal(t.press(g.x, g.z), i + 1, 'grip ' + (i + 1))
  let x = 0,
    y = 0
  for (const [u, v] of g.path) {
    for (let j = 1; j <= steps; j++) t.step(x + ((u - x) * j) / steps, y + ((v - y) * j) / steps, u !== x)
    x = u
    y = v
  }
  assert.ok(t.ready, 'height ' + (i + 1))
  assert.equal(t.release(), i + 1)
  assert.ok(g.open)
}
function hit(t, i, glove = false) {
  const tile = t.tiles[i]
  assert.equal(t.press(tile.x, tile.z, glove), i + 100)
}
function save(t, i) {
  const g = t.gates[i]
  assert.equal(t.press(g.x, g.z, true), i + 1)
}
function clear(t, order = t.gates.map((g) => g.i)) {
  for (const i of order) lift(t, i)
}

test('shipped module implements the simulation without host callbacks', async () => {
  const module = await WebAssembly.compile(bytes)
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const exports = WebAssembly.Module.exports(module).map((e) => e.name)
  for (const fn of ['init', 'restore', 'touch', 'pick', 'step', 'up', 'cue', 'assist'])
    assert.ok(exports.includes('studio_' + fn))
  const t = await newBoard()
  assert.equal(t.tiles.length, 328)
  assert.equal(t.gates.length, 18)
  assert.equal(t.tiles.filter((t) => t.fork >= 0).length, 1)
  assert.equal(t.tiles.filter((t) => t.next < 0).length, 2)
  assert.equal(t.tiles.filter((t) => t.prev < 0).length, 1)
  for (const g of t.gates) {
    assert.equal(g.a.i, g.b.prev)
    assert.equal(g.b.barrier, g.i)
    assert.equal(g.path.length, 1 + g.zone * 2)
    assert.equal(t.pick(g.x, g.z), g.i + 1)
  }
  for (const tile of t.tiles.slice(1)) {
    const p = t.tiles[tile.prev]
    assert.ok(p.i < tile.i)
    assert.ok(p.next === tile.i || p.fork === tile.i)
    const step = Math.hypot(tile.x - p.x, tile.z - p.z)
    assert.ok(step > 0.54 && step < 1.8, 'reachable tile ' + tile.i)
  }
})

test('four-gate proof changes the size of a loss with order alone', async () => {
  const t = await newBoard()
  t.reset(false, true)
  assert.equal(t.gates.length, 4)
  clear(t, [0, 3])
  hit(t, 0)
  advance(t, 500)
  const small = t.s[R.LAST_LOSS]
  assert.ok(!t.gates[0].open && t.gates[3].open)
  t.reset(false, true)
  clear(t, [1, 0])
  hit(t, 0)
  advance(t, 500)
  assert.ok(t.s[R.LAST_LOSS] > small)
  assert.equal(t.s[R.LAST_COST], 2)
  t.reset(false, true)
  clear(t)
  hit(t, 0)
  advance(t, 60)
  save(t, 1)
  advance(t, 500)
  assert.equal(t.s[R.SAVES], 1)
  assert.equal(t.s[R.MASK], 14)
})

test('hazard timing, safe releases, wrist lock, stress and wider assisted turns', async () => {
  const t = await newBoard()
  const g = t.gates[6]
  t.press(g.x, g.z)
  t.step(0, 470)
  assert.ok(t.s[R.WRIST_Y] > 0 && t.s[R.WRIST_Y] < 470)
  advance(t, 18, 0, g.path[0][1])
  assert.equal(t.s[R.LEG], 1)
  advance(t, 18, ...g.path[1], false)
  assert.equal(t.s[R.WRIST_X], 0)
  assert.equal(t.s[R.TURN], 1)
  assert.equal(t.release(), 0)
  assert.equal(t.s[R.CLEAR], 0)
  t.press(g.x, g.z)
  advance(t, 24, 490, 200)
  assert.equal(t.phase, R.ACCIDENT)
  assert.equal(t.s[R.FAULT], 2)
  assert.ok(t.s[R.LAST_FALL] > 0)
  advance(t, 500)
  assert.equal(t.s[R.LAST_COST], 0)
  t.assist(true)
  t.press(g.x, g.z)
  for (const [x, y] of g.path) advance(t, 19, x, y, false)
  assert.equal(t.release(), 7)
})

test('a one-second rescue preserves the station, while lifting too soon fails', async () => {
  const t = await newBoard()
  for (const hold of [false, true]) {
    t.reset()
    clear(t, [0, 1, 2, 3, 4])
    hit(t, 0)
    advance(t, 120)
    assert.equal(t.s[R.DOWN], 13)
    save(t, 1)
    if (!hold) t.release()
    const before = t.s.slice(),
      progress = t.settledSnapshot()
    assert.deepEqual(t.s, before, 'saving does not advance the live world')
    advance(t, 1900)
    assert.deepEqual(t.snapshot(), progress)
    assert.equal(t.s[R.EARLY], hold ? 18 : 109)
    assert.equal(t.s[R.SAVES], +hold)
    assert.equal(t.s[R.CLEAR], hold ? 4 : 0)
  }
})

test('a hit in the fork reverses through the junction, one finger protects only one branch', async () => {
  const t = await newBoard()
  clear(t)
  const fork = t.tiles.find((tile) => tile.fork >= 0)
  hit(t, fork.i)
  advance(t, 60)
  save(t, 11)
  advance(t, 3100)
  assert.equal(t.s[R.SAVES], 1)
  assert.equal(t.s[R.CLEAR], 1)
  assert.equal(t.s[R.LAST_COST], 17)
  assert.ok(t.gates[11].open)
  assert.equal(t.s[R.EARLY], 321)
})

test('a misplaced glove can start a second, disconnected collapse', async () => {
  const t = await newBoard()
  clear(t, [0, 17])
  hit(t, 0)
  advance(t, 20)
  hit(t, 327, true)
  assert.equal(t.s[R.INCIDENTS], 1)
  assert.equal(t.s[R.FRONT], 2)
  advance(t, 500)
  assert.equal(t.s[R.EARLY], 36)
  assert.equal(t.s[R.CLEAR], 0)
})

test('a long accident resets all 18 crossed gates and leaves LIVE off', async () => {
  const t = await newBoard()
  clear(t)
  assert.equal(t.s[R.BEST_RUN], 328)
  hit(t, 0)
  advance(t, 12)
  assert.deepEqual(t.settledSnapshot(), [0, 328, 0, 1, 18])
  advance(t, 3300)
  assert.equal(t.phase, R.REHEARSAL)
  assert.deepEqual(t.snapshot(), [0, 328, 0, 1, 18])
  assert.equal(t.s[R.AIR], 0)
  assert.ok(t.tiles.every((n) => !n.fall))
})

test('only a fresh rehearsal accepts a bounded save, preserving run identity', async () => {
  const t = await newBoard()
  for (const data of [
    null,
    {},
    [-1, 0, 0, 0, 0],
    [2 ** 18, 0, 0, 0, 0],
    [4, 0, 1, 2, 3],
    [0, 4, 1, 1, 19],
    [1, 1.2, 0, 0, 0]
  ])
    assert.equal(t.restore(data), false)
  clear(t, [10, 8, 4, 1])
  const state = t.snapshot()
  assert.equal(t.restore(state), false)
  const other = await newBoard()
  assert.equal(other.restore(state), true)
  assert.deepEqual(other.snapshot(), state)
  assert.deepEqual(
    other.tiles.map((x) => x.run),
    t.tiles.map((x) => x.run)
  )
  assert.deepEqual(
    other.gates.map((x) => x.open),
    t.gates.map((x) => x.open)
  )
})

test('no-glove challenge blocks assist, cuts on a fault and restarts cleanly', async () => {
  const t = await newBoard()
  t.reset(true)
  t.assist(true)
  assert.equal(t.s[R.ASSIST], 0)
  lift(t, 0)
  assert.equal(t.press(t.gates[0].x, t.gates[0].z, true), 0)
  hit(t, 0)
  advance(t, 800)
  assert.equal(t.phase, R.CUT)
  assert.equal(t.s[R.EARLY], 18)
  t.reset(true)
  assert.equal(t.remaining, 18)
  assert.equal(t.phase, R.REHEARSAL)
})

test('real inputs can win in either order, with gold first and every tile on air', async () => {
  const t = await newBoard()
  for (const challenge of [false, true]) {
    t.reset(challenge)
    assert.equal(t.cue(1), R.REHEARSAL)
    const ids = t.gates.map((g) => g.i)
    clear(t, challenge ? ids.reverse() : ids)
    assert.equal(t.s[R.CLEAR], 18)
    assert.equal(t.cue(2), R.REHEARSAL)
    assert.equal(t.cue(1), R.RACK)
    assert.equal(t.cue(3), R.RACK)
    assert.equal(t.cue(2), R.LIVE)
    assert.equal(t.s[R.AIR], 0)
    assert.equal(t.cue(3), R.BROADCAST)
    assert.equal(t.tiles[0].fall, t.clock)
    advance(t, 1)
    assert.equal(t.s[R.AIR], 1)
    advance(t, 2100)
    assert.equal(t.phase, R.WRAP)
    assert.equal(t.s[R.EARLY], 0)
    assert.equal(t.s[R.AIR], 328)
    assert.ok(t.tiles.every((tile) => tile.fall))
  }
})

test('projected handles and rescue slots fit between controls on common screens', async () => {
  const t = await newBoard()
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [640, 360],
    [667, 375],
    [844, 390],
    [1280, 800],
    [1366, 768],
    [1920, 1080]
  ]) {
    const v = new Camera()
    v.resize(w, h)
    for (const g of t.gates) {
      v.home(g.zone, true)
      v.compose(t, 0, 0, 'play', false)
      const [x, y] = v.project(g.x, 2.31, g.z)
      const [u, r] = v.project(g.x, 0.18, g.z)
      assert.ok(Math.min(x, u) >= 15 && Math.max(x, u) <= w - 15)
      assert.ok(y > (v.short ? 52 : v.portrait ? 98 : 73), [w, h, g.i, 'top'].join(','))
      assert.ok(r < h - (v.short ? 110 : v.portrait ? 184 : 170), [w, h, g.i, 'bottom'].join(','))
      const p = v.pick(u, r, 0.18)
      assert.ok(Math.hypot(g.x - p.x, g.z - p.z) < 0.00001)
    }
  }
})

test('slow frames reduce only 3D buffer resolution, without moving any grips', async () => {
  const { Stage } = await import('../src/scene/stage.js')
  const v = new Camera()
  v.resize(390, 844)
  const t = await newBoard()
  v.home(1, true)
  v.compose(t, 0, 0, 'play', false)
  const points = () => t.zone(1).map((g) => v.project(g.x, 2.31, g.z))
  const calls = []
  const fake = Object.assign(Object.create(Stage.prototype), {
    view: v,
    scale: 1,
    sampleTime: 0,
    slowTime: 0,
    fitPixels(w, h) {
      calls.push([w, h, this.scale])
    }
  })
  const ref = points()
  for (let i = 0; i < 240; i++) fake.observeFrame(1 / 60)
  fake.observeFrame(0.094)
  assert.equal(calls.length, 0)
  for (let i = 0; i < 250; i++) fake.observeFrame(1 / 21)
  assert.deepEqual(calls, [
    [390, 844, 0.83],
    [390, 844, 0.68]
  ])
  assert.deepEqual(ref, points())
})
