import { R, clamp } from './studio.js'

const keyMap = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Enter: 'grip',
  NumpadEnter: 'grip',
  KeyZ: 'grip',
  Space: 'glove',
  ShiftLeft: 'turn',
  ShiftRight: 'turn',
  KeyX: 'turn',
  KeyQ: 'prev',
  KeyE: 'next',
  KeyF: 'fast',
  Escape: 'menu',
  KeyP: 'menu',
  KeyH: 'help',
  KeyM: 'mute',
  Digit1: 'cam1',
  Digit2: 'cam2',
  Digit3: 'cam3'
}
const padMap = {
  0: 'grip',
  1: 'glove',
  2: 'turn',
  3: 'help',
  4: 'prev',
  5: 'next',
  6: 'glove',
  7: 'turn',
  8: 'mute',
  9: 'menu',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right'
}
const directions = ['left', 'right', 'up', 'down']
const inControls = (node) => node instanceof HTMLInputElement && node.type === 'range'
export class Controls {
  constructor(game) {
    this.g = game
    this.t = game.table
    this.glass = game.glass
    this.hand = game.glass.canvas
    this.device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse'
    document.getElementById('studio').dataset.device = this.device
    this.x = this.tx = this.y = this.ty = -100
    this.vx = this.vy = 0
    this.index = 0
    this.inBounds = false
    this.rawX = 0
    this.rawY = 0
    this.hold = {}
    this.padState = new Set()
    this.pressed = new Set()
    this.bind()
  }
  use(device) {
    if (device === this.device) return
    this.device = device
    document.getElementById('studio').dataset.device = device
    this.g.refresh?.()
  }
  get stick() {
    return this.device === 'pad' || this.device === 'keys'
  }
  get turning() {
    return this.right || this.hold.turn || this.device === 'touch' || this.t.s[R.ASSIST] === 1
  }
  get playing() {
    return this.g.mode === 'play' && !this.g.panel
  }
  get active() {
    return this.playing && this.t.phase <= R.LIVE
  }
  bind() {
    const g = this.g
    const handle = this.hand
    handle.addEventListener('pointerdown', (e) => this.down(e))
    handle.addEventListener('pointermove', (e) => this.move(e))
    handle.addEventListener('pointerleave', () => {
      this.inBounds = false
    })
    handle.addEventListener('pointerup', (e) => this.up(e))
    handle.addEventListener('mousedown', (e) => {
      if (e.button === 2) this.right = true
    })
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.right = false
      if (e.button === 0 && this.pointer != null && this.device === 'mouse' && !(e.buttons & 1)) {
        this.pointer = null
        if (this.t.grip || this.finger) this.finish()
      }
    })
    // Some browsers revoke capture on the secondary button's up edge,
    // even with the primary button still down. A wrist turn must not
    // count as setting the gate down. Recover capture when possible.
    handle.addEventListener('lostpointercapture', (e) => {
      if (this.pointer !== e.pointerId) return
      if (e.pointerType === 'mouse' && e.buttons & 1) {
        try {
          handle.setPointerCapture(e.pointerId)
        } catch {}
        return
      }
      this.cancel()
    })
    window.addEventListener('pointermove', (e) => {
      if (e.target !== handle && this.pointer === e.pointerId) this.move(e)
    })
    window.addEventListener('pointerup', (e) => {
      if (e.target !== handle && this.pointer === e.pointerId) this.up(e)
    })
    handle.addEventListener('pointercancel', () => this.cancel())
    handle.addEventListener('contextmenu', (e) => e.preventDefault())
    document.addEventListener('contextmenu', (e) => {
      if (this.playing) e.preventDefault()
    })
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.t.held) this.use(e.pointerType === 'touch' ? 'touch' : 'mouse')
        g.mixer.unlock()
      },
      true
    )
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || g.mode === 'loading') return
      g.mixer.unlock()
      const action = keyMap[e.code] || keyMap[e.key]
      if (!action) return
      if (g.panel || g.mode === 'title') {
        if (inControls(document.activeElement) && ['left', 'right'].includes(action)) return
        if (e.repeat) {
          e.preventDefault()
          return
        }
        e.preventDefault()
        if (!this.t.held) this.use('keys')
        this.menuKey(action)
        return
      }
      e.preventDefault()
      if (e.repeat || this.pressed.has(e.code)) return
      this.pressed.add(e.code)
      // Space and Shift can join a mouse stroke without moving the cursor.
      if (
        !(this.device === 'mouse' && (action === 'glove' || action === 'turn') && this.inBounds) &&
        !this.t.grip
      )
        this.use('keys')
      this.button(action, true)
    })
    window.addEventListener('keyup', (e) => {
      if (!this.pressed.delete(e.code)) return
      const action = keyMap[e.code]
      if (action) {
        e.preventDefault()
        this.button(action, false)
      }
    })
    window.addEventListener('blur', () => {
      this.cancel()
      g.suspend()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.cancel()
        g.suspend()
      }
    })
    window.addEventListener('gamepaddisconnected', () => {
      this.padState.clear()
      this.cancel()
      g.suspend()
    })
  }
  // Menus are real HTML controls. Native Tab traversal remains available.
  menuKey(key) {
    const g = this.g
    const root = g.panel ? document.getElementById('panel') : document.getElementById('studio')
    let controls = Array.from(root.querySelectorAll('button:not(:disabled),input:not(:disabled),a')).filter(
      (item) => item.offsetWidth > 0 && item.offsetHeight > 0
    )
    const active = document.activeElement
    let i = controls.indexOf(active)
    if (key === 'mute') return g.toggleMute()
    if (key === 'help') return g.panel === 'help' ? g.closePanel() : g.openPanel('help')
    if (key === 'menu' || key === 'glove') {
      if (g.panel) return g.closePanel()
      if (key === 'menu') return g.openPanel('settings')
    }
    if (key === 'grip' || key === 'glove') {
      if (i === -1) g.primary()
      else if (!inControls(active)) active.click()
      return
    }
    if (inControls(active) && (key === 'left' || key === 'right')) {
      active.value = clamp(+active.value + (key === 'left' ? -5 : 5), 0, 100)
      active.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    if (directions.includes(key) || key === 'prev' || key === 'next') {
      let dir = ['left', 'up', 'prev'].includes(key) ? -1 : 1
      const n = controls.length
      if (!n) return
      if (i < 0) i = dir < 0 ? 0 : -1
      const next = controls[(i + dir + n) % n]
      next.focus({ preventScroll: true })
      next.scrollIntoView({ block: 'nearest' })
    }
  }
  resetMotion() {
    this.rawX = this.rawY = 0
    this.right = false
    this.latch = ''
    this.age = 0
  }
  cancel() {
    // Releasing exactly at safety height is a valid set-down.
    if (this.t.held) {
      const n = this.t.release()
      if (n) this.g.removed(n - 1)
    }
    this.pointer = null
    this.hold = {}
    this.pressed.clear()
    this.stroke = null
    this.finger = false
    this.resetMotion()
    document.body.classList.remove('holding')
  }
  handPoint(x, y, glove) {
    const hit = this.glass.gateNear(x, y, this.device === 'touch')
    if (hit?.open === glove) return hit
    const v = this.glass.view.pick(x, y, 1.17)
    return { x: v.x, z: v.z }
  }
  down(e) {
    if (!this.active || e.button === 1 || !e.isPrimary) return
    e.preventDefault()
    this.hand.focus({ preventScroll: true })
    this.use(e.pointerType === 'touch' ? 'touch' : 'mouse')
    if (e.button === 2) {
      this.right = true
      return
    }
    this.x = this.tx = e.clientX
    this.y = this.ty = e.clientY
    this.vx = this.vy = 0
    this.inBounds = true
    this.pointer = e.pointerId
    if (e.isTrusted) this.hand.setPointerCapture(e.pointerId)
    if (this.t.phase === R.LIVE) {
      const tile = this.t.tiles[0]
      const [x, y] = this.glass.view.project(tile.x, 1, tile.z)
      if (Math.hypot(x - this.x, y - this.y) < Math.max(34, this.glass.view.scale * 1.54)) this.g.cue(3)
      else this.g.note('Push the glowing gold starter.', 1.5)
      return
    }
    if (this.t.phase === R.RACK) return
    if (
      this.t.phase === R.ACCIDENT ||
      (this.device === 'touch' && this.glass.gateNear(this.x, this.y, true)?.open)
    ) {
      this.plant()
      return
    }
    if (this.glass.view.panT < 0.95) return
    const point = this.handPoint(this.x, this.y, false)
    this.lift(point)
  }
  move(e) {
    if (!this.active || !e.isPrimary) return
    if (this.t.held && this.stick) return
    if (!this.t.held && this.t.phase === R.ACCIDENT) this.g.manualUntil = this.g.time + 2.3
    if (e.pointerType === 'touch' && this.pointer !== e.pointerId) return
    if (this.device !== 'touch' && e.pointerType === 'mouse' && e.buttons & 2) this.right = true
    if (e.pointerType === 'mouse' && !(e.buttons & 2)) this.right = false
    if (!this.inBounds) {
      this.tx = e.clientX
      this.ty = e.clientY
      this.vx = this.vy = 0
    }
    this.x = e.clientX
    this.y = e.clientY
    this.inBounds = true
    if (e.pointerType === 'mouse' && !this.t.held) this.use('mouse')
    if (this.stroke && this.t.grip && this.pointer === e.pointerId) {
      this.rawX = ((this.x - this.stroke.x) * 1000) / this.stroke.scale
      this.rawY = ((this.y - this.stroke.y) * this.stroke.dir * 1000) / this.stroke.scale
    }
    // On desktop, pointerup only fires when the last button is released.
    if (e.pointerType === 'mouse' && this.pointer === e.pointerId && !(e.buttons & 1)) this.up(e)
  }
  up(e) {
    if (!e.isPrimary) return
    if (this.pointer !== e.pointerId) return
    this.pointer = null
    this.right = false
    if (this.hand.hasPointerCapture(e.pointerId)) this.hand.releasePointerCapture(e.pointerId)
    if (this.t.grip || this.finger) this.finish()
    if (this.device === 'touch') this.inBounds = false
  }
  lift(point) {
    if (this.t.phase !== R.REHEARSAL) return
    if (this.stick && this.g.view.panT < 1) {
      this.g.view.home(this.g.view.zone, true)
      this.g.view.compose(this.t, this.g.time, 0, 'play', this.g.settings.reduced)
    }
    const id = this.t.press(point.x, point.z)
    if (id >= 100) {
      this.g.spill()
      return
    }
    if (id === 0) return
    this.index = id - 1
    const g = this.t.gates[this.index]
    this.resetMotion()
    this.stroke = this.glass.guide(g, this.stick ? null : [this.x, this.y])
    document.body.classList.add('holding')
    this.g.mixer.effect('snip', 0.6)
    this.g.onGrip(g)
  }
  finish() {
    const before = this.t.grip
    const n = this.t.release()
    this.stroke = null
    this.finger = false
    this.resetMotion()
    document.body.classList.remove('holding')
    if (n) this.g.removed(n - 1)
    else if (before) {
      this.g.mixer.effect('pin', 0.6, 0.83)
      this.g.note('Reseated safely. Follow the guide to the end.', 2.4)
    }
  }
  plant() {
    if (this.t.phase > R.ACCIDENT || this.finger) return
    if (this.t.challenge) {
      this.g.note('No emergency finger on this take.', 1.7)
      return
    }
    if (this.t.grip) this.finish()
    let point
    if (this.stick) point = this.t.gates[this.index]
    else point = this.handPoint(this.x, this.y, true)
    const phase = this.t.phase
    const id = this.t.press(point.x, point.z, true)
    this.finger = true
    if (id >= 100 && phase !== R.ACCIDENT) this.g.spill()
    if (id > 0 && id < 100) {
      this.index = id - 1
      this.g.mixer.effect('dock', 0.6, 0.66)
    }
    if (this.stick) [this.x, this.y] = this.glass.anchor(point)
  }
  select(i) {
    const n = this.t.gates.length
    this.index = (i + n) % n
    const g = this.t.gates[this.index]
    if (g.zone !== this.glass.view.zone) this.g.zone(g.zone, true)
    this.g.focusGate(g)
  }
  cycle(dir) {
    if (this.t.held) return
    const skip = this.t.phase === R.ACCIDENT
    let i = this.index
    for (let n = 0; n < 18; n++) {
      i = (i + dir + 18) % 18
      const g = this.t.gates[i]
      if (skip ? g.impact > this.t.clock : !g.open) return this.select(i)
    }
  }
  button(key, down) {
    const t = this.t,
      g = this.g
    this.hold[key] = down
    if (!down) {
      if ((key === 'grip' && (t.grip || this.finger)) || (key === 'glove' && this.finger)) this.finish()
      if (this.latch === key) this.latch = ''
      return
    }
    if (key === 'menu') {
      g.openPanel('pause')
      return
    }
    if (key === 'mute') {
      g.toggleMute()
      return
    }
    if (!this.active) return
    if (key === 'help') {
      g.openPanel('help')
      return
    }
    if (key === 'glove') {
      this.plant()
      return
    }
    if (key === 'grip' && !t.held) {
      if (t.phase === R.REHEARSAL && t.remaining === 0) g.cue(1)
      else if (t.phase === R.RACK) g.cue(2)
      else if (t.phase === R.LIVE) g.cue(3)
      else if (t.phase === R.REHEARSAL) this.lift(t.gates[this.index])
      else if (t.phase === R.ACCIDENT) this.plant()
      return
    }
    if (t.held) return
    if (t.phase !== R.REHEARSAL && t.phase !== R.ACCIDENT) return
    if (directions.includes(key)) this.cycle(['left', 'up'].includes(key) ? -1 : 1)
    if (key === 'prev' || key === 'next') g.zone((this.glass.view.zone + (key === 'next' ? 1 : 2)) % 3)
    if (key.startsWith('cam')) g.zone(+key.at(-1) - 1)
  }
  // Arrow releases are not required at guide corners. A mechanical
  // detent arrests travel on the correct axis. The wrong way still hits.
  drive() {
    const g = this.t.grip,
      s = this.t.s
    const p = g?.path[s[R.LEG]]
    if (!p || !this.stroke) return
    let dx = (this.hold.right ? 1 : 0) - (this.hold.left ? 1 : 0)
    let dy = ((this.hold.down ? 1 : 0) - (this.hold.up ? 1 : 0)) * this.stroke.dir
    if ((this.latch === 'right' && dx > 0) || (this.latch === 'left' && dx < 0)) dx = 0
    if ((this.latch === 'up' && this.hold.up) || (this.latch === 'down' && this.hold.down)) dy = 0
    if (s[R.LEG] % 2 === 1 && !this.turning) dx = 0
    const rate = s[R.ASSIST] ? 10 : 14
    const adjust = (x, k, target, axis) => {
      if (!k) return x
      if (axis && k * (target - x) >= 0 && Math.abs(target - x) <= rate) {
        this.latch = axis === 1 ? (k > 0 ? 'right' : 'left') : k * this.stroke.dir > 0 ? 'down' : 'up'
        return target
      }
      return x + k * rate
    }
    this.rawX = adjust(this.rawX, dx, p[0], s[R.LEG] % 2 ? 1 : 0)
    this.rawY = adjust(this.rawY, dy, p[1], s[R.LEG] % 2 ? 0 : 2)
  }
  animate() {
    if (this.t.grip && this.stick) this.drive()
    if (this.inBounds && this.device === 'mouse') {
      const d = this.g.settings.reduced ? 1 : 0.127,
        m = this.g.settings.reduced ? 0 : 0.69
      this.vx = this.vx * m + (this.x - this.tx) * d
      this.vy = this.vy * m + (this.y - this.ty) * d
      this.tx += this.vx
      this.ty += this.vy
    }
  }
  pollGamepad() {
    let pads
    try {
      pads = navigator.getGamepads?.()
    } catch {
      return
    }
    if (!pads) return
    const pad = Array.from(pads).find((p) => p && p.connected)
    if (!pad) return
    const current = new Set()
    for (const [index, action] of Object.entries(padMap)) if (pad.buttons[index]?.pressed) current.add(action)
    const [x = 0, y = 0] = pad.axes
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.46) {
      if (Math.abs(x) > Math.abs(y)) current.add(x > 0 ? 'right' : 'left')
      else current.add(y > 0 ? 'down' : 'up')
    }
    const old = this.padState
    this.padState = current
    for (const item of old) if (!current.has(item) && this.g.mode !== 'loading') this.button(item, false)
    for (const item of current) {
      if (old.has(item) || this.g.mode === 'loading') continue
      this.g.mixer.unlock()
      this.use('pad')
      if (this.g.panel || this.g.mode === 'title') this.menuKey(item)
      else this.button(item, true)
    }
  }
}
