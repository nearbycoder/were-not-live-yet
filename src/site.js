import { icon, stamp } from './brand.js'
import { controlCopy, labels, steps } from './manual.js'
import { testCard } from './interval.js'

const $ = (id) => document.getElementById(id)
stamp()

// Start playback in the same gesture, including when the link at the top
// is used. Once it starts, leave seeking, volume & captions to the browser.
const film = $('film'),
  roll = $('roll'),
  voice = $('outtake'),
  mic = $('mic')
roll.hidden = false
film.controls = false
function rollTape(event) {
  event.preventDefault()
  voice.pause()
  film.controls = true
  roll.hidden = true
  film.scrollIntoView({ behavior: 'instant', block: 'center' })
  film.focus({ preventScroll: true })
  film.play().catch(() => {
    roll.hidden = false
    film.controls = false
    roll.focus({ preventScroll: true })
  })
}
$('watch').onclick = rollTape
roll.onclick = rollTape
film.addEventListener('play', () => {
  voice.pause()
  film.controls = true
  roll.hidden = true
  film.closest('.receiver').classList.add('playing')
})
film.addEventListener('pause', () => film.closest('.receiver').classList.remove('playing'))
// Safari can expose both the in-band MP4 track and our WebVTT file.
// It adds a forced track *after* loadedmetadata. Select once on
// first playback and respect the viewer’s choices on every resume.
film.addEventListener(
  'playing',
  () => {
    const cc = film.querySelector('track').track
    cc.mode = 'showing'
    for (const other of film.textTracks) {
      if (other !== cc && other.mode === 'showing') other.mode = 'disabled'
    }
  },
  { once: true }
)
mic.onclick = () => {
  if (!voice.paused) {
    voice.pause()
    return
  }
  film.pause()
  voice.currentTime = 0
  $('clip-cc').textContent = '“That was the most beautiful disaster.”'
  voice.play().catch(() => {
    $('clip-cc').textContent += ' (Audio unavailable)'
  })
}
function micLamp(isOn) {
  mic.setAttribute('aria-pressed', isOn)
  $('mic-label').textContent = isOn ? 'Stop' : 'Hear Vera'
  mic.querySelector('.mic-switch').innerHTML = icon(isOn ? 'pause' : 'sound')
}
voice.onplay = () => micLamp(true)
voice.onpause = () => micLamp(false)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !document.pictureInPictureElement) {
    voice.pause()
    film.pause()
  }
})

const scenes = [
  {
    id: 'station',
    title: $('venue').textContent,
    desc: $('shot').alt,
    detail: $('tip').textContent
  },
  {
    id: 'river',
    title: 'Ferry Reach',
    desc: 'A guide bends above the ferry. Dominoes split at the lighthouse and cross two separate bridges.',
    detail:
      'Turn your wrist over the river. A spill at the fork can race down both branches. Leave a gate on one of them.'
  },
  {
    id: 'skyline',
    title: 'Beacon Hill',
    desc: 'The tweezers turn the second corner of the last gate. The whole city lights up on the risk map.',
    detail:
      'Thread the last gate through two bends. Every tile on the table is connected now. Rack the tweezers before you go live.'
  }
]
const cameras = Array.from(document.querySelectorAll('[data-cam]'))
// Native lazy loading can request the gallery during the first second of
// playback. Reserve the space and reveal the still as it approaches the screen.
const shot = $('shot')
if ('IntersectionObserver' in window) {
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      shot.hidden = false
      near.disconnect()
    },
    { rootMargin: '80px' }
  )
  near.observe($('enlarge'))
} else shot.hidden = false
let view = 0
function select(index) {
  view = (index + scenes.length) % scenes.length
  const s = scenes[view],
    file = 'media/' + s.id + '.jpg'
  for (const el of cameras) el.setAttribute('aria-pressed', el.dataset.cam === s.id)
  $('enlarge').href = file
  shot.src = file
  shot.alt = s.desc
  shot.hidden = false
  $('venue').textContent = s.title
  $('tip').textContent = s.detail
  if ($('lightbox').open) enlarge()
}
function enlarge() {
  $('full-shot').src = $('shot').src
  $('full-shot').alt = $('shot').alt
  $('name').textContent = scenes[view].title
}
for (const [i, c] of cameras.entries()) c.onclick = () => select(i)
$('enlarge').onclick = (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  enlarge()
  $('lightbox').showModal()
}
$('next').onclick = () => select(view + 1)
$('prev').onclick = () => select(view - 1)
$('lightbox').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    select(view + (e.key === 'ArrowRight' ? 1 : -1))
  }
})
for (const modal of document.querySelectorAll('dialog'))
  modal.addEventListener('click', (event) => {
    if (event.target !== modal) return
    const { left, right, top, bottom } = modal.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      modal.close()
  })

const devices = Object.keys(labels).map((key) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.device = key
  button.innerHTML = icon(key === 'touch' ? 'hand' : key) + labels[key]
  button.onclick = () => explain(key)
  $('devices').append(button)
  return button
})
function explain(key) {
  for (const b of devices) b.setAttribute('aria-pressed', b.dataset.device === key)
  $('steps').innerHTML = steps
    .map((name, i) => '<li><div><h3>' + name + '</h3><p>' + controlCopy[key][i] + '</p></div></li>')
    .join('')
}
explain(matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse')
for (const group of [devices, cameras])
  for (const [i, button] of group.entries()) {
    button.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const n = group.length
      const k =
        e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n
      group[k].focus()
      group[k].click()
    }
  }

const row = $('row')
for (let i = 0; i < 12; i++) {
  const domino = document.createElement('i')
  domino.style.setProperty('--wait', i * 61 + 'ms')
  row.append(domino)
}
const comments = [
  'We were saving those.',
  'The little man on the platform has filed a complaint.',
  'There goes the weather forecast.',
  'All right. One more take.'
]
let result = 0,
  timer
row.onclick = () => {
  const fallen = row.classList.toggle('ran')
  row.setAttribute('aria-label', fallen ? 'Reset the dominoes' : 'Tip a domino')
  clearTimeout(timer)
  $('complaint').textContent = ''
  if (fallen)
    timer = setTimeout(() => {
      $('complaint').textContent = comments[result++ % comments.length]
    }, 680)
}
testCard($)
