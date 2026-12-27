import { lines } from './dialogue.js'
import { clamp } from './studio.js'
const levelNames = ['music', 'fx', 'voice']
const url = (name) => '../audio/' + name + '.mp3'
export const defaults = () => ({
  muted: false,
  music: 60,
  fx: 75,
  voice: 95,
  captions: true,
  assist: false,
  reduced: matchMedia('(prefers-reduced-motion:reduce)').matches
})
export class RecordBook {
  constructor() {
    this.data = { settings: defaults(), save: null, best: null, clean: null, shows: 0, heard: [] }
    try {
      const data = JSON.parse(localStorage.getItem('wntv.channel18.v1'))
      if (data && typeof data === 'object') {
        if (data.settings)
          for (const [name, v] of Object.entries(this.data.settings)) {
            const x = data.settings[name]
            if (typeof v === typeof x) this.data.settings[name] = typeof v === 'number' ? clamp(x, 0, 100) : x
          }
        for (const k of ['best', 'clean', 'shows']) {
          const v = data[k]
          if (Number.isSafeInteger(v) && v >= 0) this.data[k] = v
        }
        if (Array.isArray(data.heard)) this.data.heard = data.heard.filter((x) => typeof x === 'string')
        if (data.save && Array.isArray(data.save.progress)) this.data.save = data.save
      }
    } catch {
      this.private = true
    }
  }
  write() {
    try {
      localStorage.setItem('wntv.channel18.v1', JSON.stringify(this.data))
    } catch {
      this.private = true
    }
  }
}

// WebAudio starts only on an interaction. Captions have their own clock
// and remain available when storage or audio isn't available in a frame.
export class Mixer {
  constructor(settings) {
    this.settings = settings
    this.cache = new Map()
    this.buffers = new Map()
    this.time = 0
    this.lastFx = -9
    this.reading = 0
    this.cueToken = 0
    this.scoreToken = 0
    this.suspended = false
  }
  unlock() {
    if (!this.ctx) {
      const Constructor = window.AudioContext || window.webkitAudioContext
      if (!Constructor) return
      try {
        this.ctx = new Constructor({ latencyHint: 'interactive' })
      } catch {
        return
      }
      const c = this.ctx
      const safety = c.createDynamicsCompressor()
      safety.threshold.value = -9
      safety.knee.value = 8
      safety.ratio.value = 9
      safety.attack.value = 0.002
      safety.release.value = 0.12
      const master = (this.master = c.createGain())
      master.connect(safety)
      safety.connect(c.destination)
      this.levels = {}
      for (const name of levelNames) {
        const gain = c.createGain()
        gain.connect(master)
        this.levels[name] = gain
      }
      this.apply()
      for (const clip of [
        'snip',
        'pin',
        'bell',
        'rocker',
        'bone1',
        'bone2',
        'bone3',
        'bone4',
        'crank',
        'dock',
        'cascade',
        'ahead',
        'forty',
        'apart',
        'after-hours'
      ])
        this.load(clip)
    }
    if (!this.suspended && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }
  apply() {
    if (!this.ctx) return
    const s = this.settings,
      t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(s.muted ? 0 : 0.83, t, 0.012)
    this.levels.music.gain.setTargetAtTime((s.music / 100) * (this.reading > 0.05 ? 0.29 : 0.8), t, 0.09)
    this.levels.fx.gain.setTargetAtTime((s.fx / 100) * 0.7, t, 0.016)
    this.levels.voice.gain.setTargetAtTime((s.voice / 100) * 1.1, t, 0.018)
  }
  load(name) {
    const c = this.ctx
    if (!c) return Promise.resolve(null)
    if (!this.cache.has(name)) {
      const promise = fetch(url(name))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((raw) => c.decodeAudioData(raw))
        .then((b) => {
          this.buffers.set(name, b)
          return b
        })
        .catch(() => null)
      this.cache.set(name, promise)
    }
    return this.cache.get(name)
  }
  play(name, channel = 'fx', gain = 0.7, rate = 1, pan = 0, repeat = false) {
    const b = this.buffers.get(name)
    if (!b || !this.ctx) return null
    const c = this.ctx
    const src = c.createBufferSource()
    src.buffer = b
    src.playbackRate.value = rate
    src.loop = repeat
    const trim = c.createGain()
    trim.gain.value = gain
    src.connect(trim)
    if (pan && c.createStereoPanner) {
      const stereo = c.createStereoPanner()
      stereo.pan.value = clamp(pan, -0.9, 0.9)
      trim.connect(stereo)
      stereo.connect(this.levels[channel])
    } else trim.connect(this.levels[channel])
    src.start()
    return { src, trim }
  }
  stop(sound, seconds = 0.04) {
    if (!this.ctx || !sound) return
    const { src, trim } = sound,
      t = this.ctx.currentTime
    trim.gain.cancelScheduledValues(t)
    trim.gain.setTargetAtTime(0, t, seconds * 0.24)
    try {
      src.stop(t + seconds)
    } catch {}
  }
  music(name) {
    if (!this.ctx || this.song === name) return
    this.song = name
    const token = ++this.scoreToken
    this.stop(this.bed, 0.45)
    this.bed = null
    if (!name) return
    this.load(name).then(() => {
      if (this.scoreToken === token)
        this.bed = this.play(name, 'music', name === 'fanfare' ? 0.72 : 0.86, 1, 0, name === 'after-hours')
    })
  }
  effect(name, gain = 0.63, rate = 1, pan = 0) {
    if (!this.ctx || this.settings.muted) return
    if (this.buffers.has(name)) this.play(name, 'fx', gain, rate, pan)
    else {
      const now = this.time
      this.load(name).then(() => {
        if (this.time - now < 0.32) this.play(name, 'fx', gain, rate, pan)
      })
    }
  }
  tile(id, pan, air) {
    // Bound the peak and the number of clicks even if multiple fronts
    // arrive in one render frame or the player skips the reset.
    if (this.time - this.lastFx < 0.031) return
    this.lastFx = this.time
    this.effect('bone' + (1 + (id % 4)), air ? 0.5 : 0.48, 0.89 + ((id * 317) % 24) / 100, pan)
  }
  say(id, force = false) {
    if (!lines[id] || (!force && this.reading > 0)) return false
    this.stop(this.voice)
    const token = ++this.cueToken
    this.line = id
    this.reading = lines[id].seconds
    this.apply()
    if (this.ctx) {
      const now = this.time
      this.load(id).then((b) => {
        if (!b || token !== this.cueToken || this.time - now > 0.85) return
        this.voice = this.play(id, 'voice', 1)
        this.reading = b.duration
      })
    }
    return true
  }
  silence() {
    this.cueToken++
    this.stop(this.voice)
    this.reading = 0
    this.line = null
    this.apply()
  }
  tick(dt) {
    this.time += dt
    if (this.reading > 0) {
      this.reading = Math.max(0, this.reading - dt)
      if (!this.reading) {
        this.line = null
        this.apply()
      }
    }
  }
  pause(toggle) {
    this.suspended = toggle
    const ctx = this.ctx
    if (!ctx) return
    if (toggle) ctx.suspend().catch(() => {})
    else ctx.resume().catch(() => {})
  }
}
