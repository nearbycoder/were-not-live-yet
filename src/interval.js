// The station test card. Six independent pairs of shoes, one costume.
// This drawing deliberately needs no image, audio or network requests.
const ink = '#132927'
const cast = [
  ['#ae6242', '#322321', 'quiff', 'waxed', true],
  ['#ffd39a', '#9c471e', 'part', 'broom', false],
  ['#d98c54', '#241d20', 'high', 'beard', true],
  ['#88402c', '#363033', 'curly', 'waxed', false],
  ['#ffbb7d', '#4a2920', 'part', 'broom', true],
  ['#e89a60', '#d6d6bb', 'high', 'beard', false]
]
const hairdo = {
  part: 'M-23 -1Q-29-30-2-27Q23-32 23-6L20 5L15-10Q10-11 3-18Q-4-7-19-10L-20 3Z',
  quiff: 'M-23 1Q-28-12-22-20Q-21-25-18-25Q-15-40 3-32Q21-33 21-18Q25-16 22-1L17 0L15-14Q-3-7-17-14L-19 2Z',
  high: 'M-20 5Q-32-7-19-17Q-14-18-14-11L-17 3ZM20 5Q32-7 19-17Q14-18 14-11L17 3Z',
  curly:
    'M-24 2Q-34-9-27-15Q-33-27-20-27Q-14-39-5-34Q5-41 14-31Q26-34 26-22Q34-13 24-5L21 1L17-8Q15-17 11-15Q4-11-2-16Q-9-12-16-16L-20 2Z'
}
const whiskers = {
  waxed: 'M0 7C-8 6-12 18-19 9Q-16 23 0 14Q16 23 19 9C12 18 8 6 0 7',
  broom: 'M-14 17Q-14 5 0 7Q14 5 14 17L7 16L6 13L5 17L-5 17L-7 14L-7 17Z',
  beard: 'M-20 4Q-17 12-13 12Q-4 5 0 8Q5 6 14 12Q19 9 20 4Q25 31 0 31Q-24 32-20 4Z'
}
function father([skin, hair, cut, style, glasses], i) {
  const specs =
    '<g stroke="' +
    ink +
    '" stroke-width="2.5" fill="#edf9eb" fill-opacity=".32"><circle cx="-10" cy="0" r="8"/><circle cx="10" cy="0" r="8"/><path d="M-2 0h4M-18-2h-5m41 0h5"/></g>'
  return `<g transform="translate(${132 + i * 88} ${219 - [3, 0, 9, 2, 0, 9][i]})"><g class="dad dad${i}" style="--delay:${i * -0.14}s">
    <path d="M-14 22V55H14V22" fill="${skin}"/>
    <circle cx="-20" cy="4" r="7" fill="${skin}"/><circle cx="20" cy="4" r="7" fill="${skin}"/>
    <rect x="-21" y="-25" rx="20" width="42" height="53" fill="${skin}"/>
    <path d="${hairdo[cut]}" fill="${hair}"/>
    <path d="M-14 -7l8 -2M6-9l8 2" stroke-width="3" stroke="${hair}" stroke-linecap="round"/>
    ${glasses ? specs : ''}
    <g fill="${ink}"><ellipse cx="-8" cy="0" rx="2" ry="3"/><ellipse cx="12" cy="0" rx="2" ry="3"/></g>
    <path d="${whiskers[style]}" fill="${hair}"/>
    <path d="M-3 1Q-5 10 1 10Q7 10 5 6" fill="${skin}" stroke="#52231d" stroke-opacity=".47" stroke-width="1.6"/>
    <path d="M-4 18Q2 22 6 17" fill="none" stroke="${style === 'beard' ? '#ffe6b8' : ink}" stroke-width="2.3" stroke-linecap="round"/>
    ${i === 3 ? '<path d="M-26 -23Q-24 -50 7 -47Q23 -45 23 -28L35 -27Q34 -21 -26 -23" fill="#ed492b"/><circle cy="-35" r="6" fill="#ffdf82"/>' : ''}
    <path d="M-31 39L-16 29L0 39L16 29L31 39" fill="#ffdf83" stroke="${ink}" stroke-width="3"/>
  </g></g>`
}
function segment(i) {
  return `<g transform="translate(${132 + i * 88} 298)" style="--delay:${-0.14 * i}s">
    <g class="walk"><path d="M-18 18V61L4 62Q7 49-8 48L-9 21" fill="#344f56" stroke="${ink}" stroke-width="5"/></g>
    <g class="walk back"><path d="M12 21V61L35 61Q38 49 23 48L21 26" stroke="${ink}" stroke-width="5" fill="#eb6436"/></g>
    <g class="dad">
      <ellipse rx="54" ry="53" fill="${i % 2 ? '#7bb552' : '#94cb53'}" stroke="${ink}" stroke-width="5"/>
      <path d="M-46 -3Q-41-40-14-43" fill="none" stroke="#c4df71" stroke-width="6" stroke-linecap="round"/>
      <circle cx="-17" cy="2" r="13" fill="#f5d860"/><circle cx="12" cy="18" r="8" fill="#f9eb8c"/>
    </g>
  </g>`
}
function picture() {
  const colors = ['#fff7d6', '#f9be50', '#67d9da', '#69ae63', '#bc6986', '#ee5232', '#35789b', '#25252d']
  const bars = colors
    .map((c, i) => '<rect x="' + i * 96 + '" width="96" height="480" fill="' + c + '"/>')
    .join('')
  const marks = Array.from(
    { length: 48 },
    (_, i) =>
      '<rect x="' + i * 16 + '" width="16" height="12" fill="' + (i % 2 ? '#18282a' : '#fff1ce') + '"/>'
  ).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 480" role="img" aria-label="Six dads in one green caterpillar suit march across Channel 18’s color bars.">
    ${bars}
    <path d="M0 75h768v325H0Z" fill="#2b5553" opacity=".81"/>
    <circle cx="384" cy="240" r="225" fill="#efe6c9" stroke="${ink}" stroke-width="6"/>
    <circle cx="384" cy="240" r="209" fill="none" stroke="#849990" stroke-dasharray="3 14" stroke-width="14"/>
    <path d="M384 12V455M0 237H768" stroke="#254d4c" stroke-width="2" opacity=".4"/>
    <g transform="translate(0 64)">${marks}</g><g transform="translate(0 397)">${marks}</g>
    <rect x="157" y="51" width="454" height="65" rx="4" fill="${ink}"/>
    <g text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" letter-spacing="4" font-size="50">
      <text fill="#ffedc7" x="384" y="101">WNTV ★ CHANNEL 18</text>
      <text fill="${ink}" x="384" y="152" font-size="27" font-family="IBM Plex Mono, monospace" id="test-message">PLEASE STAND BY</text>
      <path d="M72 384H696V455H72Z" fill="${ink}"/>
      <text fill="#ffedc7" x="384" y="437" font-size="46">Six Dads in a Caterpillar</text>
    </g>
    <ellipse cx="383" cy="359" rx="323" ry="9" fill="${ink}" opacity=".52"/>
    <path d="M140 306Q6 348 39 265Q50 304 119 271Z" fill="#699641" stroke="${ink}" stroke-width="6"/>
    ${cast.map(father).join('')}
    ${cast.map((_, i) => segment(i)).join('')}
    <g class="dad">
      <path d="M637 217L619 175M673 218L691 174" stroke="${ink}" stroke-width="7"/>
      <g fill="#f6ba48" stroke="${ink}" stroke-width="4"><circle cx="616" cy="171" r="11"/><circle cx="694" cy="169" r="11"/></g>
      <path d="M586 268Q602 188 664 203Q732 211 718 278Q718 349 636 343Q581 337 586 268Z" fill="#a8cf55" stroke="${ink}" stroke-width="6"/>
      <g fill="#ffedc7" stroke="${ink}" stroke-width="4"><ellipse cx="645" cy="253" rx="21" ry="27"/><ellipse cx="689" cy="251" rx="20" ry="27"/></g>
      <g fill="${ink}"><circle cx="654" cy="255" r="10"/><circle cx="697" cy="254" r="10"/></g>
      <path d="M628 284Q656 305 695 283Q663 337 628 284Z" fill="${ink}"/>
      <ellipse cx="608" cy="278" rx="12" ry="7" fill="#ed6935"/>
    </g>
  </svg>`
}
export function testCard($) {
  const panel = $('pattern')
  const card = $('test-pattern'),
    cue = $('step-in')
  let step = 0
  const calls = ['PLEASE STAND BY', 'LEFT FOOT, DADS!', 'YOUR OTHER LEFT!', 'ALL TWELVE. LOVELY.']
  $('ident').onclick = () => {
    if (!card.firstChild) card.innerHTML = picture()
    panel.showModal()
  }
  cue.onclick = () => {
    step = (step + 1) % calls.length
    card.dataset.walk = step
    $('test-message').textContent = calls[step]
    $('test-message').setAttribute('aria-live', 'polite')
    cue.textContent = ['Cue the crew', 'Next step', 'One more', 'Back to marks'][step]
  }
}
