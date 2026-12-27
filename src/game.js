import { Studio, R, pad, stepTime, clamp } from './studio.js'
import { Stage } from './scene/stage.js'
import { Glass, SignalMap } from './glass.js'
import { Controls } from './input.js'
import { Mixer, RecordBook } from './audio.js'
import { lines } from './dialogue.js'
import { icon, stamp } from './brand.js'
import { Panels } from './panels.js'
import { Porches } from './window.js'
import { titles } from './studio.js'

const el = (id) => document.getElementById(id)
const set = (id, val) => {
  const node = el(id)
  if (node.textContent !== String(val)) node.textContent = val
}
const show = (id, visible) => {
  const node = el(id)
  if (node.hidden === !!visible) node.hidden = !visible
}
const story = ['phones', 'porch', 'both']
const button = (id, fn) => el(id).addEventListener('click', fn)

class Broadcast {
  constructor(table) {
    this.table = table
    this.mode = 'loading'
    this.panel = null
    this.book = new RecordBook()
    this.settings = this.book.data.settings
    this.mixer = new Mixer(this.settings)
    this.stage = new Stage(el('set'), table)
    this.view = this.stage.view
    this.glass = new Glass(el('hand'), this.view, table)
    this.map = new SignalMap(el('map'), table)
    this.porches = new Porches(el('porches'))
    this.input = new Controls(this)
    this.panels = new Panels(this)
    this.time = 0
    this.stored = 0
    this.acc = 0
    this.last = 0
    this.until = 0
    this.zoneButtons = Array.from(el('switcher').children)
    this.queue = []
    this.played = new Set()
    this.nextSpeech = 0
    this.prompt = null
    this.recent = new Map()
    this.hooks()
    this.apply()
    this.title()
    this.frame = this.frame.bind(this)
  }
  hooks() {
    const book = this.book.data
    button('begin', () => this.begin(!!book.save, this.challenge))
    button('fresh', () => this.openPanel('restart'))
    button('tour', () => {
      this.nextCamera()
      this.mixer.effect('rocker', 0.41)
    })
    button('challenge', () => {
      this.challenge = !this.challenge
      el('challenge').setAttribute('aria-pressed', this.challenge)
      this.mixer.effect('rocker')
      set(
        'deck',
        this.challenge
          ? 'No glove. No early falls. Gold goes first, on air.'
          : 'One last domino show. Eighteen safety gates. Try not to knock the city down.'
      )
      this.setTitleButton()
    })
    button('mute', () => this.toggleMute())
    button('help', () => this.openPanel('help'))
    button('title-help', () => this.openPanel('help'))
    button('pause', () => this.openPanel('pause'))
    button('mix', () => this.openPanel('settings'))
    button('rack', () => this.cue(1))
    button('live', () => this.cue(2))
    button('skip-wave', () => {
      this.speed = !this.speed
      this.refresh()
    })
    this.zoneButtons.forEach((b, i) => (b.onclick = () => this.zone(i)))
    window.addEventListener('resize', () => {
      if (!innerWidth || !innerHeight || (innerWidth === this.view.w && innerHeight === this.view.h)) return
      this.input.cancel()
      this.stage.resize(innerWidth, innerHeight)
      this.glass.resize()
      this.sightlines()
      this.map.resize()
      this.refresh()
      this.redraw = true
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.last = performance.now()
        this.redraw = true
      }
    })
    window.addEventListener('pagehide', () => {
      this.save()
    })
    el('set').addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.suspend()
    })
    el('set').addEventListener('webglcontextrestored', () => {
      this.stage.pieces.reset()
      this.redraw = true
    })
  }
  apply() {
    this.table.assist(this.settings.assist)
    this.mixer.apply()
    this.book.write()
    document.body.dataset.motion = this.settings.reduced ? 'off' : 'on'
    let mute = el('mute')
    mute.innerHTML = icon(this.settings.muted ? 'muted' : 'sound')
    mute.setAttribute('aria-label', this.settings.muted ? 'Unmute sound' : 'Mute sound')
    mute.title = (this.settings.muted ? 'Unmute' : 'Mute') + ' (M)'
  }
  toggleMute() {
    this.settings.muted = !this.settings.muted
    this.apply()
    if (!this.settings.muted) {
      this.mixer.unlock()
      this.mixer.effect('pin')
    }
  }
  openPanel(k) {
    this.panels.open(k)
  }
  closePanel() {
    this.panels.close()
  }
  suspend() {
    if (this.mode === 'play' && !this.panel && this.table.phase < R.WRAP) this.openPanel('pause')
    if (this.mode === 'closing' && !this.panel) this.openPanel('pause')
    if (this.mode === 'title') this.mixer.pause(true)
  }
  primary() {
    if (this.panel) el('panel-body').querySelector('[data-act]')?.click()
    else if (this.mode === 'title') el('begin').click()
  }
  setMode(mode) {
    this.mode = mode
    document.body.dataset.scene = mode
    document.body.classList.remove('broadcasting')
    this.redraw = true
    for (const id of ['loader', 'title']) show(id, mode === (id === 'loader' ? 'loading' : 'title'))
    show('mix', mode === 'title')
    show('help', mode === 'play')
    show('pause', mode !== 'title')
    show('topline', mode === 'play')
    show('bottom', mode === 'play')
    show('final-set', mode === 'closing')
    show('report', false)
    show('caption', false)
    this.until = 0
  }
  setTitleButton() {
    const save = this.book.data.save
    set(
      'begin-text',
      this.challenge ? 'Start challenge' : save ? 'Resume · ' + this.savedCount() + '/18' : 'Start rehearsal'
    )
    show('fresh', !!save && !this.challenge)
  }
  savedCount() {
    const bitmask = this.book.data.save?.progress?.[0]
    return (bitmask >>> 0).toString(2).split('1').length - 1
  }
  nextCamera() {
    if (this.mode !== 'title') return
    this.view.home((this.view.zone + 1) % 3, true)
    this.switchAt = this.time + 12
    this.redraw = true
  }
  title() {
    this.mixer.music(null)
    this.mixer.silence()
    const data = this.book.data
    this.setMode('title')
    this.switchAt = this.time + 12
    this.table.reset()
    this.stage.pieces.reset()
    this.view.home(0, true)
    this.challenge = false
    el('challenge').setAttribute('aria-pressed', 'false')
    set('deck', 'One last domino show. Eighteen safety gates. Try not to knock the city down.')
    this.setTitleButton()
    set(
      'best',
      data.best != null
        ? 'Best · ' + data.best + ' early falls  /  ' + data.shows + ' on air'
        : 'Studio A · Final transmission'
    )
    if (this.input.stick) el('begin').focus({ preventScroll: true })
    this.last = performance.now()
  }
  begin(resume = false, challenge = false) {
    const t = this.table,
      book = this.book.data
    const save = book.save
    this.input.cancel()
    t.reset(!!challenge)
    const continued = resume && !challenge && save && t.restore(save.progress)
    this.stored = continued && Number.isSafeInteger(save.ticks) && save.ticks >= 0 ? save.ticks : 0
    const z = continued && [0, 1, 2].includes(save.zone) ? save.zone : 0
    this.stage.pieces.reset()
    this.speed = false
    this.acc = 0
    this.manualUntil = 0
    this.queue = []
    this.prompt = null
    this.played = new Set(continued ? book.heard : [])
    this.nextSpeech = this.time
    this.mixer.pause(false)
    this.mixer.unlock()
    this.mixer.silence()
    this.mixer.music('after-hours')
    this.mixer.effect('rocker')
    for (const id of [...Object.keys(lines), 'fanfare', 'ovation']) this.mixer.load(id)
    this.setMode('play')
    this.sightlines()
    this.map.resize()
    this.zone(z, false, true)
    this.apply()
    this.goodnight = false
    this.reveal = 0
    this.refresh()
    this.save()
    if (!continued) {
      if (!book.shows && !challenge) {
        this.speak('forty')
        this.speak('apart')
      } else if (challenge && !this.justHeard('shot')) this.speak('shot')
    } else if (!book.shows) {
      if (t.s[R.CLEAR] >= 7) this.speak('phones')
      if (t.s[R.CLEAR] >= 11) this.speak('porch')
      if (t.s[R.CLEAR] >= 13) this.speak('both')
    }
    this.last = performance.now()
    el('hand').focus({ preventScroll: true })
  }
  sightlines() {
    if (this.mode !== 'play') return
    const top = el('topline').getBoundingClientRect()
    const desk = el('desk').getBoundingClientRect()
    const edge = Math.max(0, top.left - (this.view.short ? 11 : 22))
    const header = top.bottom + (this.view.portrait && !this.view.short ? 40 : 0)
    this.view.limits(header, desk.height, edge)
  }
  save() {
    const t = this.table,
      d = this.book.data
    if (this.mode !== 'play' || t.challenge || t.phase === R.BROADCAST || t.phase === R.WRAP) return
    const progress = t.settledSnapshot()
    d.save =
      progress[0] || progress[1]
        ? { progress, zone: this.view.zone, ticks: this.stored + t.s[R.ACTIVE] }
        : null
    d.heard = Array.from(this.played).filter((n) => this.mixer.line !== n || this.mixer.reading < 0.8)
    this.book.write()
  }
  zone(n, keep = false, now = false) {
    if (this.table.held || this.table.phase > R.ACCIDENT) return
    if (!now && this.table.phase === R.ACCIDENT) this.manualUntil = this.time + 3
    if (n !== this.view.zone && !now) this.mixer.effect('rocker', 0.56, 0.89 + n * 0.08)
    this.view.home(n, now || this.settings.reduced || this.table.phase === R.ACCIDENT)
    if (!keep) {
      const open = this.table.phase === R.ACCIDENT
      this.input.index = (
        this.table.zone(n).find((g) => (open ? g.impact > this.table.clock : !g.open)) ||
        this.table.zone(n)[0]
      ).i
    }
    this.refresh()
    if (this.mode === 'play' && this.table.phase === R.REHEARSAL) {
      if (n === 1 && !now) this.speak('fork')
      if (!now) this.save()
    }
  }
  focusGate(g) {
    this.refresh()
    set('announcement', 'Gate ' + (g.i + 1) + ', ' + (g.open ? 'open' : g.shape ? 'turning' : 'straight'))
  }
  onGrip(g) {
    this.until = 0
    this.refresh()
  }
  cue(k) {
    const t = this.table,
      old = t.phase
    if (t.cue(k) === old) return
    this.queue = this.queue.filter((name) => story.includes(name))
    this.prompt = null
    this.mixer.effect(k === 1 ? 'dock' : k === 2 ? 'rocker' : 'pin', 0.91)
    if (k === 1) this.promptAfter('standby', 0.83)
    if (k === 2) {
      this.view.home(0, true)
      this.promptAfter('gold', 0.45)
    }
    if (k === 3) {
      this.resultSeconds = Math.floor((this.stored + t.s[R.ACTIVE]) / 120)
      this.mixer.music('fanfare')
      // A fast first take can beat the spoken setup. Carry those
      // particular lines into the broadcast, with no pause in play.
      if (!this.book.data.shows) {
        this.queue = story.filter((k) => !this.played.has(k))
        this.nextSpeech = Math.max(this.time + 0.55, this.time + this.mixer.reading + 0.51)
      }
      this.view.home(0, true)
      this.input.inBounds = false
    }
    this.save()
    this.refresh()
  }
  removed(i) {
    const t = this.table,
      s = t.s
    this.stage.pieces.fly(i)
    this.mixer.effect('pin', 0.83, 1.22)
    this.mixer.effect('bell', 0.47, 0.91 + i * 0.023)
    const c = s[R.CLEAR]
    const gate = t.gates[i]
    const full = t.zone(gate.zone).every((g) => g.open)
    if (!t.remaining) {
      this.queue = this.queue.filter((name) => story.includes(name))
      this.promptAfter('rack', 0.93)
      this.note('All 18 gates out', 2.5)
    } else {
      if (c === 2) this.speak('clock')
      if (c === 7) this.speak('phones')
      if (c === 11) this.speak('porch')
      if (c === 13) this.speak('both')
      if (full) {
        const next = t.gates.find((g) => !g.open)
        this.note(titles[gate.zone] + ' clear. Switch to ' + titles[next.zone] + '.', 3.3)
      } else this.note(gate.a.run + ' tiles connected', 1.37)
      const next = [...t.gates.slice(i + 1), ...t.gates.slice(0, i)].find((g) => !g.open)
      if (this.input.stick && next) this.input.select(next.i)
    }
    this.save()
    this.refresh()
  }
  spill() {
    const t = this.table
    this.until = 0
    this.speed = false
    this.input.stroke = null
    this.manualUntil = this.time + 2
    this.prompt = null
    if (this.input.stick) {
      const next = t.zone(this.view.zone).find((g) => g.impact > t.clock)
      if (next) this.input.index = next.i
    }
    document.body.classList.remove('holding')
    if (!t.challenge && t.s[R.THREATS] && !this.played.has('ahead')) this.speak('ahead', true)
    this.mixer.effect('bone3', 0.87, 0.86)
    this.refresh()
    this.save()
  }
  recovered() {
    const t = this.table,
      s = t.s
    let lost = s[R.LAST_COST]
    this.note(
      s[R.LAST_LOSS] +
        ' fell · ' +
        (lost ? lost + ' gate' + (lost > 1 ? 's' : '') + ' back' : 'All progress kept'),
      3.12
    )
    if (s[R.LAST_LOSS] >= 48) this.speak('disaster')
    else if (s[R.FAULT] === 2 && this.view.zone > 0) this.speak('turns')
    else if (this.view.zone === 0 && s[R.INCIDENTS] >= 2) this.speak('complaint')
    if (!t.remaining) this.promptAfter('rack', 0.93)
    const local = t.zone(this.view.zone).find((g) => !g.open)
    if (local) this.input.index = local.i
    this.input.finger = false
    this.speed = false
    this.mixer.effect('dock', 0.49, 1.14)
    this.save()
    this.refresh()
  }
  interruption() {
    const { line, reading } = this.mixer
    if (story.includes(line) && reading > 0.89) {
      this.played.delete(line)
      if (!this.queue.includes(line)) this.queue.unshift(line)
    }
  }
  // A confirmation can arrive a single frame after the previous one.
  // The onscreen prompt is immediate. Only a player who hesitates hears
  // the corresponding line. A cue already on the air can finish.
  promptAfter(name, delay) {
    this.prompt = { name, after: this.time + delay }
  }
  justHeard(line) {
    return this.time - (this.recent.get(line) ?? -Infinity) < 35
  }
  stillRelevant(name) {
    if (name === 'fork') return this.view.zone === 1
    if (name === 'clock' || name === 'complaint') return this.view.zone === 0
    if (name === 'turns') return this.view.zone > 0
    if (name === 'both' && this.table.phase === R.BROADCAST) return this.table.elapsed < 11.35
    return true
  }
  speak(line, force = false) {
    if (!force && (this.played.has(line) || this.queue.includes(line))) return
    if (force) {
      this.interruption()
      this.queue = this.queue.filter((k) => story.includes(k) && this.table.phase === R.ACCIDENT)
      this.mixer.say(line, true)
      this.played.add(line)
      this.recent.set(line, this.time)
      this.nextSpeech = this.time + lines[line].seconds + 1.6
    } else this.queue.push(line)
  }
  note(words, seconds = 1.8) {
    set('report', words)
    this.until = this.time + seconds
  }
  tickSpeech(dt) {
    const mixer = this.mixer
    mixer.tick(dt)
    if ((this.prompt || this.queue.length) && !mixer.reading && this.time > this.nextSpeech) {
      while (this.queue.length && !this.stillRelevant(this.queue[0])) this.queue.shift()
      const line = this.prompt
        ? this.time > this.prompt.after
          ? this.prompt.name
          : null
        : this.queue.shift()
      if (line && mixer.say(line)) {
        this.prompt = null
        this.played.add(line)
        this.recent.set(line, this.time)
        this.nextSpeech = this.time + lines[line].seconds + (this.table.phase === R.BROADCAST ? 0.55 : 1.08)
      }
    }
    const captions = !!mixer.line && this.settings.captions
    show('caption', captions)
    document.body.classList.toggle('captioning', captions)
    if (mixer.line) set('spoken', lines[mixer.line].text)
    const report = this.time < this.until && !this.table.grip && this.mode === 'play'
    show('report', report)
    el('direction').hidden = report
  }
  refresh() {
    if (this.mode !== 'play') return
    const t = this.table,
      s = t.s,
      input = this.input,
      mode = input.device
    const zone = this.view.zone,
      grip = t.grip,
      air = t.phase === R.LIVE || t.phase === R.BROADCAST
    const accident = t.phase === R.ACCIDENT,
      challenge = t.challenge
    const selected = t.gates[input.index]
    const key = mode === 'keys',
      padMode = mode === 'pad',
      touch = mode === 'touch'
    const start = key ? 'Enter' : padMode ? 'A' : touch ? 'Tap' : 'Click'
    let dir, help
    if (t.phase === R.BROADCAST) {
      dir = 'The final transmission'
      help = ''
    } else if (accident) {
      const hazard = s[R.THREATS] > 0
      dir = challenge
        ? 'Early fall'
        : !hazard
          ? 'Wave contained'
          : t.glove
            ? 'Hold until the wave stops'
            : 'Catch it at an empty slot'
      help = challenge
        ? 'Challenge ends on the first fall'
        : !hazard
          ? 'Standing sections are safe'
          : touch
            ? 'Hold a green ring ahead of the wave'
            : input.stick
              ? '← → Choose a ring · Hold ' + (key ? 'Space' : 'B')
              : 'Hold a green ring with a click or Space'
      if (s[R.BLOCKED] !== -1 && !hazard) dir = 'Blocked at ' + pad(s[R.BLOCKED] + 1)
      else if (hazard && t.glove && s[R.BLOCKED] === t.glove.i) dir = 'Another wave · Move the glove'
    } else if (t.phase === R.REBUILD) {
      dir = 'Resetting fallen tiles'
      help = 'Standing sections keep their progress'
    } else if (t.phase === R.LIVE) {
      dir = 'Push the gold starter'
      help = input.stick
        ? 'Press ' + start + ' to start the show'
        : start + ' the gold tile at the start of the track'
    } else if (t.phase === R.RACK) {
      dir = 'Switch the studio live'
      help = input.stick ? 'Press ' + start + ' for LIVE' : start + ' the red LIVE switch'
    } else if (!t.remaining) {
      dir = 'Park the tweezers'
      help = input.stick ? 'Press ' + start + ' to rack the tool' : start + ' the rack beside LIVE'
    } else if (grip) {
      const leg = s[R.LEG],
        p = grip.path[leg]
      const side = leg % 2 === 1
      const wrist = input.stroke
      const arrow = t.ready
        ? ''
        : side
          ? p[0] > grip.path[leg - 1][0]
            ? '→'
            : '←'
          : wrist?.dir === 1
            ? '↓'
            : '↑'
      const metal = key ? 'Enter' : padMode ? 'A' : touch ? 'your finger' : 'left'
      const assist = s[R.ASSIST] === 1
      dir = t.ready
        ? 'Clear  ·  Release ' + metal
        : side
          ? 'Turn the wrist  ' + arrow
          : 'Follow the guide  ' + arrow
      if (t.ready) help = 'Let go to remove gate ' + pad(grip.i + 1)
      else if (input.stick)
        help = 'Hold ' + metal + '  +  ' + (side && !assist ? (key ? 'Shift' : 'X') + '  +  ' : '') + arrow
      else if (side && !touch && !assist) help = 'Keep left down · Add right or Shift and slide ' + arrow
      else
        help = touch
          ? 'Keep dragging ' + arrow + '  ·  Let the tips catch up'
          : 'Keep left down · Watch the tips'
    } else {
      const clear = t.zone(zone).every((g) => g.open)
      dir = clear
        ? 'This district is clear'
        : !s[R.CLEAR]
          ? 'Lift a striped gate'
          : zone === 0
            ? 'Keep the tiles standing'
            : zone === 1
              ? 'Turn at the corner'
              : 'Follow both turns'
      if (clear) {
        const next = t.gates.find((g) => !g.open)
        help =
          (key ? 'Press ' + (next.zone + 1) + ' for ' : padMode ? 'LB / RB  ·  ' : start + ' ') +
          titles[next.zone]
      } else if (input.stick) {
        help = '← → Select · Hold ' + start + ' + arrow to lift'
        if (selected?.open) help = '← → Select another gate'
      } else if (touch) help = 'Hold a number · Trace the guide · Release'
      else
        help =
          zone && !s[R.ASSIST]
            ? 'Hold left to lift · Add right or Shift to turn'
            : 'Hold left on a number · Drag along the guide'
    }
    set('direction', dir)
    set('action-hint', help)
    set('brief', help)
    set('place', titles[zone])
    document.body.classList.toggle('broadcasting', t.phase === R.BROADCAST)
    set('signal', air ? 'Live' : challenge ? 'Challenge' : accident ? 'Spill' : 'Rehearsal')
    el('status').className = air ? 'live' : accident ? 'danger' : ''
    set('count', pad(s[R.CLEAR]))
    set('risk-label', air ? 'On air' : accident ? 'Fallen' : 'Longest run')
    set('risk', air ? s[R.AIR] : accident ? s[R.DOWN] : s[R.BEST_RUN])
    set('early', s[R.EARLY])
    el('rack').disabled = t.remaining !== 0 || t.phase !== R.REHEARSAL
    el('rack').classList.toggle('parked', t.phase >= R.RACK)
    el('live').disabled = t.phase !== R.RACK
    el('live').classList.toggle('on', air)
    show('skip-wave', accident || t.phase === R.REBUILD)
    el('skip-wave').innerHTML = (this.speed ? 'Normal' : 'Speed up') + ' ' + icon('fast')
    document.body.classList.toggle('spilling', accident || t.phase === R.REBUILD)
    document.body.classList.toggle('ready', t.ready)
    this.zoneButtons.forEach((button, i) => {
      button.disabled = t.held || t.phase > R.ACCIDENT
      button.classList.toggle('active', zone === i)
      button.classList.toggle(
        'done',
        t.zone(i).every((g) => g.open)
      )
      button.classList.toggle('alert', accident && t.zone(i).some((g) => g.impact > t.clock))
      button.setAttribute('aria-pressed', i === zone)
    })
    this.refreshState = [
      t.phase,
      s[R.GRIP],
      s[R.LEG],
      s[R.READY],
      s[R.FINGER],
      s[R.BLOCKED],
      s[R.THREATS],
      s[R.LINKS],
      input.device
    ].join(',')
  }
  step() {
    const t = this.table,
      s = t.s,
      old = t.phase,
      leg = s[R.LEG],
      saved = s[R.SAVES]
    const input = this.input
    const oldDown = s[R.DOWN]
    input.animate()
    t.step(input.rawX, input.rawY, input.turning)
    if (s[R.DOWN] !== oldDown && [50, 133, 231, 288].includes(s[R.DOWN]))
      this.mixer.effect('cascade', t.phase === R.BROADCAST ? 0.55 : 0.42, 0.93 + (s[R.DOWN] % 9) / 50)
    if (t.grip && s[R.LEG] !== leg) {
      if (input.stick) {
        const [x, y] = t.grip.path[leg]
        input.rawX = x
        input.rawY = y
        input.latch = leg % 2 === 0 ? (input.stroke.dir > 0 ? 'down' : 'up') : x > 0 ? 'right' : 'left'
      }
      this.mixer.effect(t.ready ? 'bell' : 'pin', t.ready ? 0.34 : 0.57, t.ready ? 1.4 : 1 + 0.09 * s[R.LEG])
    }
    if (t.phase !== old) {
      if (t.phase === R.ACCIDENT) this.spill()
      if (t.phase === R.REBUILD) this.mixer.effect('crank', 0.54, 2.85)
      if (t.phase === R.REHEARSAL) this.recovered()
      if (t.phase === R.CUT) this.openPanel('cut')
      if (t.phase === R.WRAP) this.wrap()
    }
    if (s[R.SAVES] !== saved) {
      this.note('Blocked at ' + pad(s[R.BLOCKED] + 1), 2)
      this.mixer.effect('bell', 0.77, 1.55)
      if (!this.played.has('east') && !t.gates[s[R.BLOCKED]].b.fall) this.speak('east')
      this.save()
    }
    if (t.phase === R.ACCIDENT && s[R.FRONT] && s[R.LAST_FALL] === t.clock) {
      // Keep manual camera selection during a rescue. Follow unattended
      // fronts after a short lead so the scale of a long loss is visible.
      const side = t.nearestZone(t.tiles[s[R.SINK]].x)
      if (
        !t.glove &&
        side !== this.view.zone &&
        this.time > this.manualUntil &&
        !this.settings.reduced &&
        !this.input.stick &&
        s[R.DOWN] > 20
      ) {
        this.view.home(side, true)
        this.manualUntil = this.time + 2.05
        this.refresh()
      }
    }
    if (t.phase === R.BROADCAST && this.settings.reduced) {
      const side = t.nearestZone(t.tiles[s[R.SINK]].x)
      if (this.view.zone !== side) this.view.home(side, true)
    }
  }
  wrap() {
    const t = this.table,
      s = t.s,
      d = this.book.data
    if (s[R.AIR] !== s[R.TILES]) throw Error('Incomplete transmission')
    d.shows++
    d.best = d.best == null ? s[R.EARLY] : Math.min(d.best, s[R.EARLY])
    if (!s[R.EARLY]) d.clean = d.clean == null ? this.resultSeconds : Math.min(d.clean, this.resultSeconds)
    if (!t.challenge) {
      d.save = null
      d.heard = []
    }
    this.book.write()
    this.mixer.effect('ovation', 0.65)
    this.queue = []
    this.prompt = null
    this.speak('window', true)
    this.reveal = 0
    this.setMode('closing')
  }
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.1)
    this.last = now
    if (document.hidden) return requestAnimationFrame(this.frame)
    this.input.pollGamepad()
    if (!this.panel && this.mode === 'play') this.stage.observeFrame(dt)
    this.update(dt)
    requestAnimationFrame(this.frame)
  }
  update(dt) {
    const t = this.table,
      s = t.s
    if (this.panel && !this.redraw) return
    if (!this.panel) this.time += dt
    else dt = 0
    const reduced = this.settings.reduced
    if (this.mode === 'play') {
      const fast =
        (this.input.hold.fast || this.speed || (this.input.device === 'pad' && this.input.hold.turn)) &&
        (t.phase === R.ACCIDENT || t.phase === R.REBUILD)
      this.acc += dt * (fast ? 4.5 : 1)
      while (this.acc + 1e-9 >= stepTime && !this.panel && this.mode === 'play') {
        this.acc -= stepTime
        this.step()
      }
      if (this.mode === 'play') {
        this.tickSpeech(dt)
        this.stage.draw(dt, this.time, 'play', reduced)
        this.glass.draw(this.input, this.time, reduced)
        const inspected = this.glass.inspected
        this.map.draw(this.view.zone, inspected)
        if (t.phase === R.REHEARSAL) {
          set('risk-label', inspected ? 'If lifted' : 'Longest run')
          set('risk', inspected ? inspected.a.run + inspected.b.run : s[R.BEST_RUN])
        }
        const pieces = this.stage.pieces
        for (const id of pieces.active)
          this.mixer.tile(id, (t.tiles[id].x - this.view.center.x) / 20, t.phase === R.BROADCAST)
        pieces.active.clear()
        if (
          this.refreshState !==
          [
            t.phase,
            s[R.GRIP],
            s[R.LEG],
            s[R.READY],
            s[R.FINGER],
            s[R.BLOCKED],
            s[R.THREATS],
            s[R.LINKS],
            this.input.device
          ].join(',')
        )
          this.refresh()
        if (s[R.DOWN]) {
          set('risk', s[R.DOWN])
          set('early', s[R.EARLY])
          if (t.phase === R.BROADCAST) {
            set('air-count', s[R.AIR])
            const i = t.nearestZone(this.view.center.x)
            set('place', titles[i])
            this.zoneButtons.forEach((button, j) => button.classList.toggle('active', i === j))
          }
        }
      }
    } else if (this.mode === 'closing') {
      this.reveal += dt
      this.porches.draw(this.reveal, reduced)
      if (this.reveal >= 2.04 && !this.goodnight) {
        this.speak('blink', true)
        this.goodnight = true
      }
      if (this.reveal >= 6.97 && this.goodnight === true) {
        this.speak('goodnight', true)
        this.goodnight = 2
      }
      this.tickSpeech(dt)
      if (this.reveal > 11.6 && !this.panel) {
        this.mixer.music(null)
        this.openPanel('end')
      }
    } else if (this.mode === 'title') {
      if (!reduced && this.time >= this.switchAt) this.nextCamera()
      if (!reduced || this.redraw) this.stage.draw(dt, this.time, 'title', reduced)
    }
    this.redraw = false
  }
}

export async function boot() {
  stamp()
  const [table] = await Promise.all([
    Studio.load(),
    document.fonts.load('800 20px "Barlow Condensed"'),
    document.fonts.load('24px "Bebas Neue"')
  ])
  const app = new Broadcast(table)
  app.update(0)
  app.last = performance.now()
  return app
}
