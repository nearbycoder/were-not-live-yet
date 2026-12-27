import { boot } from '../src/game.js'
import { R } from '../src/studio.js'

const get = (s) => document.querySelector(s)
const search = new URLSearchParams(location.search)
const nextFrame = () =>
  new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      channel.port2.close()
      resolve()
    }
    channel.port2.postMessage('')
  })
const controls = {
  keys: {
    a: 'Enter',
    b: 'Space',
    x: 'ShiftLeft',
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    menu: 'Escape',
    help: 'KeyH',
    mute: 'KeyM',
    next: 'KeyE',
    prev: 'KeyQ',
    f: 'KeyF'
  },
  pad: {
    a: 0,
    b: 1,
    x: 2,
    help: 3,
    prev: 4,
    next: 5,
    mute: 8,
    menu: 9,
    up: 12,
    down: 13,
    left: 14,
    right: 15
  }
}
function check(condition, message) {
  if (!condition) throw new Error(message)
}
class DeskTest {
  constructor(game) {
    this.app = game
    this.t = game.table
    this.input = game.input
    this.set = get('#hand')
    this.pad = {
      connected: true,
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      axes: [0, 0, 0, 0]
    }
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => (this.device === 'pad' ? [this.pad] : [])
    })
    this.device = 'mouse'
    this.results = []
    this.progress = 'ready'
    this.prevX = 0
    this.prevY = 0
    this.roll = 0
  }
  state() {
    const { app: g, t } = this
    return {
      progress: this.progress,
      device: this.device,
      mode: g.mode,
      panel: g.panel,
      zone: g.view.zone,
      gates: t.s[R.CLEAR],
      phase: t.phase,
      hold: t.grip?.i,
      leg: t.s[R.LEG],
      score: t.snapshot(),
      air: t.s[R.AIR],
      focus: document.activeElement?.id,
      action: get('#direction').textContent,
      caption: get('#caption').hidden ? '' : get('#spoken').textContent
    }
  }
  run(seconds = 0) {
    this.app.update(seconds)
    return this.state()
  }
  async draw(seconds = 0.016) {
    this.app.update(seconds)
    if (++this.roll % 7 === 0) await nextFrame()
  }
  get stick() {
    return this.device === 'keys' || this.device === 'pad'
  }
  button(k, down = true) {
    if (this.device === 'pad') {
      this.pad.buttons[controls.pad[k]].pressed = down
      this.input.pollGamepad()
    } else {
      const code = controls.keys[k]
      window.dispatchEvent(
        new KeyboardEvent(down ? 'keydown' : 'keyup', { key: code, code, bubbles: true, cancelable: true })
      )
    }
  }
  tap(k) {
    this.button(k)
    this.button(k, false)
  }
  click(selector) {
    const b = get(selector)
    check(b && b.offsetWidth > 0 && !b.disabled, selector + ' missing or disabled')
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const rect = b.getBoundingClientRect()
    const u = rect.left + rect.width / 2,
      v = rect.top + rect.height / 2
    check(b.contains(document.elementFromPoint(u, v)), selector + ' is covered')
    const data = {
      bubbles: true,
      cancelable: true,
      pointerType: this.device,
      isPrimary: true,
      clientX: u,
      clientY: v,
      pointerId: 7
    }
    for (const type of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(type, data))
    b.click()
  }
  pointer(type, x = this.prevX, y = this.prevY, buttons = 0) {
    this.prevX = x
    this.prevY = y
    this.set.dispatchEvent(
      new PointerEvent('pointer' + type, {
        bubbles: true,
        cancelable: true,
        pointerType: this.device,
        pointerId: 7,
        button: type === 'move' ? -1 : 0,
        buttons,
        clientX: x,
        clientY: y,
        isPrimary: true
      })
    )
  }
  marker(i) {
    return this.app.glass.marker(this.t.gates[i])
  }
  tile(i) {
    const a = this.t.tiles[i]
    return this.app.view.project(a.x, 1.17, a.z).slice(0, 2)
  }
  canPress(x, y) {
    check(x > 0 && y > 0 && x < innerWidth && y < innerHeight, 'target off screen ' + JSON.stringify([x, y]))
    check(document.elementFromPoint(x, y) === this.set, 'UI overlaps target ' + JSON.stringify([x, y]))
  }
  async start(device = 'mouse') {
    this.device = device
    if (this.stick) this.tap('a')
    else this.click('#begin')
    await this.draw(0.6)
    check(this.app.mode === 'play', 'could not enter play')
  }
  async zone(i) {
    if (this.app.view.zone === i) return
    if (this.stick) for (let j = 0; j < 3 && this.app.view.zone !== i; j++) this.tap('next')
    else this.click('[data-zone="' + i + '"]')
    await this.draw(0.6)
    check(this.app.view.zone === i, 'camera ' + i)
  }
  select(i) {
    if (this.stick) for (let j = 0; j < 18 && this.input.index !== i; j++) this.tap('right')
    check(!this.stick || this.input.index === i, 'select ' + i)
  }
  async grip(i) {
    await this.zone(Math.floor(i / 6))
    const [x, y] = this.marker(i)
    this.canPress(x, y)
    if (this.stick) {
      this.select(i)
      this.button('a')
    } else this.pointer('down', x, y, 1)
    await this.draw(0.05)
    check(this.t.grip?.i === i, 'grip gate ' + (i + 1))
    return this.input.stroke
  }
  async drag(i, j, frames = 16) {
    const g = this.t.gates[i]
    const a = g.path[j - 1] || [0, 0],
      b = g.path[j]
    const { x, y, dir, scale } = this.input.stroke
    const horizontal = a[0] !== b[0]
    const arrow = horizontal ? (a[0] < b[0] ? 'right' : 'left') : dir > 0 ? 'down' : 'up'
    if (this.stick) {
      if (horizontal) this.button('x')
      this.button(arrow)
      await this.draw(
        (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) / 120 / (this.t.s[R.ASSIST] ? 10 : 14) + 0.15
      )
      this.button(arrow, false)
      if (horizontal) this.button('x', false)
    } else {
      for (let k = 1; k <= frames; k++) {
        const pos = a.map((v, z) => v + ((b[z] - v) * k) / frames)
        const u = x + (pos[0] * scale) / 1000,
          v = y + (pos[1] * dir * scale) / 1000
        check(
          u > 1 && u < innerWidth - 1 && v > 1 && v < innerHeight - 1,
          'guide off screen at ' + (i + 1) + ' ' + [u, v].join(',')
        )
        this.pointer('move', u, v, horizontal && this.device === 'mouse' ? 3 : 1)
        await this.draw(0.035)
      }
    }
    check(this.t.s[R.LEG] === j + 1, 'follow leg ' + (j + 1) + ' of gate ' + (i + 1))
  }
  release() {
    if (this.stick) this.button('a', false)
    else this.pointer('up')
  }
  async lift(i, frames = 7) {
    const g = this.t.gates[i]
    await this.grip(i)
    for (let j = 0; j < g.path.length; j++) await this.drag(i, j, frames)
    check(this.t.ready, 'release cue ' + (i + 1))
    this.release()
    await this.draw(0.64)
    check(g.open, 'lift ' + (i + 1))
    return i + 1
  }
  async fill(order) {
    for (const i of order || this.t.gates.map((g) => g.i)) {
      this.progress = this.device + ' · lifting ' + (i + 1)
      if (!this.t.gates[i].open) await this.lift(i)
    }
    return this.state()
  }
  async goLive() {
    for (let i = 1; i <= 3; i++) {
      if (this.stick) this.tap('a')
      else if (i < 3) this.click(i === 1 ? '#rack' : '#live')
      else {
        const p = this.tile(0)
        this.canPress(...p)
        this.pointer('down', ...p, 1)
        this.pointer('up')
      }
      await this.draw(0.1)
      check(this.t.phase === R.REBUILD + i, 'cue ' + i)
    }
    return this.state()
  }
  async finish() {
    await this.draw(18)
    check(this.t.s[R.AIR] === 328 && this.app.mode === 'closing', 'all tiles broadcast')
    for (const step of [2.2, 5.2, 4.55]) await this.draw(step)
    check(this.app.panel === 'end', 'end card')
    return this.state()
  }
  async fault() {
    if (this.stick) {
      await this.grip(2)
      this.button('left')
      await this.draw(0.44)
      this.button('left', false)
      this.release()
    } else if (this.t.challenge) {
      // Pull a closed gate off-axis. On small phones the magnetic
      // handle can catch taps on the two tiles immediately beside it.
      const { x, y, scale } = await this.grip(2)
      this.pointer('move', x + (x > innerWidth / 2 ? -1 : 1) * scale * 0.66, y, 1)
      await this.draw(0.33)
      this.release()
    } else {
      const p = this.tile(11)
      this.canPress(...p)
      this.pointer('down', ...p, 1)
      this.pointer('up')
    }
    await this.draw(0.033)
    check(this.t.phase === R.ACCIDENT, 'spill triggered')
  }
  async rescue() {
    const g = this.app,
      t = this.t
    await this.lift(0)
    await this.lift(1)
    await this.fault()
    check(g.book.data.save.progress[0] === 0, 'settled spill saved immediately')
    const i = this.stick ? 0 : 1
    await this.draw(0.18)
    const [x, y] = this.marker(i)
    this.canPress(x, y)
    if (this.stick) {
      this.select(i)
      this.button('b')
    } else if (this.device === 'touch') this.pointer('down', x, y, 1)
    else {
      this.pointer('move', x, y)
      this.button('b')
    }
    check(t.glove?.i === i, 'finger placed')
    await this.draw(2.8)
    check(t.s[R.SAVES] === 1, 'block')
    if (this.device === 'touch') this.pointer('up')
    else this.button('b', false)
    await this.draw(1)
    check(t.phase === R.REHEARSAL, 'reset')
    check(t.s[R.CLEAR] === 1 && t.gates[i].open, 'protected gate')
    check(g.book.data.save.progress[0] === 1 << i, 'save reflects block')
    return this.state()
  }
  async menus() {
    const g = this.app
    if (this.stick) {
      this.tap('help')
      check(g.panel === 'help', 'open instructions')
      this.tap('b')
      this.tap('menu')
    } else {
      this.click('#help')
      check(g.panel === 'help', 'open instructions')
      this.click('#close')
      this.click('#pause')
    }
    check(g.panel === 'pause', 'pause')
    const then = this.t.clock
    await this.draw(0.8)
    check(then === this.t.clock, 'clock paused')
    if (this.stick) {
      this.tap('down')
      this.tap('down')
      this.tap('a')
      check(g.panel === 'settings', 'open settings')
      this.tap('a')
      check(g.settings.muted, 'mute')
      this.tap('a')
      this.tap('b')
      this.tap('a')
    } else {
      this.click('[data-act="settings"]')
      this.click('[data-toggle="muted"]')
      check(g.settings.muted, 'mute')
      this.click('[data-toggle="muted"]')
      this.click('[data-act="close"]')
      this.click('[data-act="resume"]')
    }
    check(!g.panel && !g.settings.muted, 'resume')
  }
  async complete(device) {
    check(this.app.mode === 'title', 'title')
    this.progress = device + ' · menus and rescue'
    await this.start(device)
    await this.menus()
    await this.rescue()
    await this.fill()
    await this.goLive()
    await this.finish()
    const end = this.state()
    if (this.stick) this.tap('a')
    else this.click('[data-act="again"]')
    await this.draw(0.1)
    check(!this.app.panel && this.t.phase === R.REHEARSAL && this.t.remaining === 18, 'another take')
    if (this.stick) {
      this.tap('menu')
      for (let i = 0; i < 4; i++) this.tap('down')
      this.tap('a')
    } else {
      this.click('#pause')
      this.click('[data-act="title"]')
    }
    check(this.app.mode === 'title', 'title after retry')
    this.results.push({ device, air: end.air, falls: end.score[1], saves: end.score[2], replayed: true })
  }
  async challenge(device) {
    this.device = device
    if (this.stick) {
      check(document.activeElement.id === 'begin', 'title button focus')
      this.tap('down')
      this.tap('down')
      this.tap('a')
    } else this.click('#challenge')
    check(this.app.challenge === true, 'challenge switch')
    if (this.stick) {
      this.tap('up')
      this.tap('up')
      this.tap('a')
    } else this.click('#begin')
    await this.draw(0.6)
    check(this.t.challenge, 'challenge enabled')
    await this.fault()
    await this.draw(8)
    check(this.app.panel === 'cut', 'cut card')
    if (this.stick) this.tap('a')
    else this.click('[data-act="perfect"]')
    await this.draw(0.5)
    check(!this.app.panel && this.t.challenge, 'challenge retry')
    const route = [6, 9, 11, 7, 8, 10, 0, 1, 3, 4, 5, 13, 14, 15, 16, 17, 12, 2]
    await this.fill(route)
    await this.goLive()
    await this.finish()
    this.results.push({ device, challenge: true, air: this.t.s[R.AIR], falls: this.t.s[R.EARLY] })
    if (this.stick) {
      this.tap('down')
      this.tap('a')
    } else this.click('[data-act="title"]')
    check(this.app.mode === 'title', 'title after challenge')
  }
  async check(which) {
    const devices = which === 'all' ? ['mouse', 'touch', 'keys', 'pad'] : [which]
    for (const d of devices) await this.complete(d)
    if (which === 'all') for (const d of ['keys', 'pad', 'touch', 'mouse']) await this.challenge(d)
    this.progress = 'PASS'
    document.title = 'PASS · ' + this.results.length + ' broadcasts'
    console.log(this.results)
    return this.results
  }
}
async function main() {
  if (search.has('blocked'))
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      }
    })
  // The test build uses its own origin. Never run on the release site.
  if (search.has('test') && !search.has('blocked')) localStorage.removeItem('wntv.channel18.v1')
  const q = (window.q = new DeskTest(await boot()))
  await document.fonts.ready
  await new Promise((resolve) => requestAnimationFrame(resolve))
  if (search.has('test')) await q.check(search.get('test'))
}
main().catch((e) => {
  document.title = 'FAIL · ' + e.message
  window.failure = e.message + '\n' + e.stack
  console.error(e)
})
