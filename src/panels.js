import { controlCopy, labels, steps } from './manual.js'
import { icon } from './brand.js'
import { R, pad } from './studio.js'
const el = (id) => document.getElementById(id)
const appendButton = (label, act, style = 'pale', pic = '') =>
  '<button class="hard-button ' +
  style +
  '" data-act="' +
  act +
  '">' +
  (pic ? icon(pic) : '') +
  label +
  '</button>'
function recap(game) {
  const s = game.table.s
  return (
    '<dl class="tally-card">' +
    [
      ['On air', s[R.AIR]],
      ['Early falls', s[R.EARLY]],
      ['Saves', s[R.SAVES]]
    ]
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>')
      .join('') +
    '</dl>'
  )
}
export class Panels {
  constructor(game) {
    this.g = game
    this.body = el('panel-body')
    this.returns = []
    this.body.addEventListener('click', (e) => {
      const b = e.target.closest('button')
      if (!b) return
      if (b.dataset.control) {
        this.help(b.dataset.control)
        this.body.querySelector('[data-control="' + b.dataset.control + '"]').focus({ preventScroll: true })
        return
      }
      if (b.dataset.toggle) {
        const k = b.dataset.toggle
        game.settings[k] = !game.settings[k]
        b.setAttribute('aria-pressed', game.settings[k])
        game.apply()
        return
      }
      if (b.dataset.act) this.act(b.dataset.act)
    })
    this.body.addEventListener('input', (e) => {
      if (!e.target.dataset.setting) return
      game.settings[e.target.dataset.setting] = +e.target.value
      e.target.nextElementSibling.textContent = e.target.value + '%'
      game.apply()
    })
    el('close').onclick = () => this.close()
    el('modal').addEventListener('click', (e) => {
      if (e.target === el('modal')) this.close()
    })
    el('modal').addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return
      const all = [...el('panel').querySelectorAll('button:not(:disabled),input,a')].filter(
        (x) => x.offsetParent
      )
      if (e.shiftKey && document.activeElement === all[0]) {
        e.preventDefault()
        all.at(-1)?.focus()
      } else if (!e.shiftKey && document.activeElement === all.at(-1)) {
        e.preventDefault()
        all[0]?.focus()
      }
    })
  }
  act(k) {
    const g = this.g
    if (k === 'close') return this.close()
    if (k === 'resume') return this.dismiss()
    if (k === 'start' || k === 'again' || k === 'perfect') {
      this.dismiss()
      g.begin(false, k === 'perfect' || (k === 'again' && g.table.challenge))
      return
    }
    if (k === 'title') {
      this.dismiss()
      g.title()
      return
    }
    this.open(k)
  }
  close() {
    if (['end', 'cut'].includes(this.g.panel)) return
    if (this.returns.length) this.show(this.returns.pop())
    else this.dismiss()
  }
  dismiss() {
    const g = this.g
    this.returns = []
    g.panel = null
    el('modal').hidden = true
    for (const n of el('studio').children) if (n !== el('modal')) n.inert = false
    if (!document.hidden) g.mixer.pause(false)
    if (g.mode === 'play') el('hand').focus({ preventScroll: true })
    else if (g.input.stick) el('begin').focus({ preventScroll: true })
    g.last = performance.now()
    g.refresh()
  }
  open(k) {
    const g = this.g
    if (g.mode === 'loading' || g.panel === k) return
    if (g.panel) this.returns.push(g.panel)
    else {
      g.input.cancel()
      g.mixer.pause(true)
    }
    this.show(k)
  }
  show(k) {
    const g = this.g,
      s = g.table.s
    g.panel = k
    const modal = el('modal')
    modal.hidden = false
    modal.dataset.panel = k
    for (const n of el('studio').children) if (n !== modal) n.inert = true
    const set = (title, small, html) => {
      el('panel-title').textContent = title
      el('eyebrow').textContent = small
      this.body.innerHTML = html
    }
    el('close').hidden = ['end', 'cut'].includes(k)
    if (k === 'pause') {
      set(
        'Show paused',
        'WNTV  /  Studio A',
        appendButton('Resume', 'resume', '', 'play') +
          appendButton('How to play', 'help', 'dark', 'help') +
          appendButton('Settings', 'settings', 'dark', 'tune') +
          '<div class="panel-actions">' +
          appendButton('Start over', 'restart', 'dark', 'reset') +
          appendButton('Title', 'title', 'dark', 'back') +
          '</div>' +
          '<p class="note">' +
          (g.book.private
            ? 'This browser keeps your rehearsal in this tab only.'
            : 'Your rehearsal is saved on this device.') +
          '</p>'
      )
    } else if (k === 'settings') {
      const prefs = g.settings
      const toggle = (key, label, detail = '') =>
        '<button class="toggle" data-toggle="' +
        key +
        '" aria-pressed="' +
        prefs[key] +
        '"><span>' +
        label +
        (detail ? '<small>' + detail + '</small>' : '') +
        '</span><i class="switch"></i></button>'
      const levels = Object.entries({ music: 'Music', fx: 'Effects', voice: 'Voice' })
        .map(
          ([key, name]) =>
            '<label class="slider"><span>' +
            name +
            '</span><input data-setting="' +
            key +
            '" type="range" min="0" max="100" step="5" value="' +
            prefs[key] +
            '"><output>' +
            prefs[key] +
            '%</output></label>'
        )
        .join('')
      set(
        'Settings',
        'Control room',
        toggle('muted', 'Mute all') +
          levels +
          toggle('captions', 'Captions') +
          toggle('reduced', 'Reduced motion', 'Still cameras, fewer moving lights.') +
          (g.table.challenge && g.mode === 'play'
            ? '<p class="note">A steady hand assist is unavailable in the challenge.</p>'
            : toggle('assist', 'Steady hand', 'Wider guides and automatic turns.')) +
          appendButton('Done', 'close')
      )
    } else if (k === 'help') {
      set('How to play', 'Take out the gates. Keep the tiles up.', '')
      this.help(g.input.device)
    } else if (k === 'restart') {
      set(
        'Start over?',
        'New take',
        '<p>This replaces your saved rehearsal. Your best broadcast stays on file.</p><div class="panel-actions">' +
          appendButton('Go back', 'close', 'dark') +
          appendButton('Start over', 'again', '', 'reset') +
          '</div>'
      )
    } else if (k === 'cut') {
      set(
        'Cut!',
        'No emergency finger',
        '<p>Gold has to fall first, on air. You took out ' +
          s[R.CLEAR] +
          ' of 18 gates before the spill.</p>' +
          recap(g) +
          appendButton('Try again', 'perfect', '', 'reset') +
          appendButton('Title', 'title', 'dark')
      )
    } else if (k === 'end') {
      const sec = g.resultSeconds
      const clean = s[R.EARLY] === 0
      set(
        'Good night, Channel 18.',
        g.table.challenge ? 'Challenge complete' : clean ? 'Perfect transmission' : 'End of transmission',
        '<p>The whole town blinked back. For the first time in forty years, Vera heard good night from both sides of the glass.</p>' +
          recap(g) +
          '<p class="note">Prep time ' +
          Math.floor(sec / 60) +
          'm ' +
          pad(sec % 60) +
          's · Longest setback ' +
          s[R.MAX_LOSS] +
          ' gate' +
          (s[R.MAX_LOSS] === 1 ? '' : 's') +
          '<br>Personal best ' +
          g.book.data.best +
          ' early fall' +
          (g.book.data.best === 1 ? '' : 's') +
          (g.book.data.clean != null ? ' · Clean in ' + g.book.data.clean + 's' : '') +
          '</p>' +
          appendButton('Another take', 'again', '', 'reset') +
          (!g.table.challenge ? appendButton('No emergency finger', 'perfect', 'dark') : '') +
          '<button data-act="title" class="text-key">Return to title</button>'
      )
    }
    const first = this.body.querySelector(
      '[data-act="resume"],[data-act="again"],[data-act="perfect"],[data-act="close"],[data-toggle],button'
    )
    if (first) first.focus({ preventScroll: true })
    el('panel').scrollTop = 0
  }
  help(mode) {
    const choices = Object.keys(controlCopy)
      .map(
        (k) =>
          '<button data-control="' + k + '" aria-pressed="' + (mode === k) + '">' + labels[k] + '</button>'
      )
      .join('')
    this.body.innerHTML =
      '<div class="input-choices">' +
      choices +
      '</div><ol class="help-list">' +
      controlCopy[mode]
        .map(
          (p, i) =>
            '<li>' +
            icon(['gate', 'tweezers', 'glove', 'play'][i]) +
            '<div><strong>' +
            steps[i] +
            '</strong><p>' +
            p +
            '</p></div></li>'
        )
        .join('') +
      '</ol><p class="note">A wave resets only the gates it crosses. Leave an easy gate between two long runs until the end. In the challenge, your glove stays off and a single early fall ends the take.</p>' +
      appendButton('Got it', 'close')
  }
}
