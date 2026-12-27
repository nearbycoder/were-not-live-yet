const symbols = {
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  play: '<path fill="currentColor" stroke="none" d="M5.3 3.6 Q5.3 1.7 7.1 2.8 L21 11.1 Q22.6 12 21 12.9 L7.1 21.2 Q5.3 22.3 5.3 20.4Z"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z M15.5 8.5c2 2 2 5 0 7 M19 5c4 4 4 10 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M16 15l6-6"/>',
  pause: '<path stroke-width="4.5" stroke-linecap="butt" d="M8 4v16 M16 4v16"/>',
  help: '<circle cx="12" cy="12" r="9.3"/><path d="M9 9a3 3 0 116 0c0 2.2-3 2-3 4.5 M12 17v.01"/>',
  tune: '<path d="M5 3v8m0 4v6M12 3v3m0 4v11M19 3v11m0 4v3M3 11h4v4H3zM10 6h4v4h-4zM17 14h4v4h-4z"/>',
  close: '<path d="m5 5 14 14 M19 5 5 19"/>',
  back: '<path d="M21 12H3m8-8-8 8 8 8"/>',
  next: '<path d="M3 12h18m-8-8 8 8-8 8"/>',
  launch: '<path d="M5 19 19 5M5 5h14v14"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  reset: '<path d="M4 10a8.5 8.5 0 111.8 8.2M4 4v6h6"/>',
  check: '<path d="m4 12 5 5L21 5"/>',
  bolt: '<path d="m14 2-11 12h7l-1 8 12-13h-8z"/>',
  glove:
    '<path d="M7 14V4a2 2 0 014 0v6a2 2 0 014 0v1a2 2 0 014 0c1.8 0 2.3 1.1 2 3l-1.2 5-1.9 2.5H10L3 15c-1.4-1.9.7-4 2.1-2.8Z"/>',
  hand: '<path d="M7 13V5a1.6 1.6 0 1 1 3.2 0v6V3a1.6 1.6 0 1 1 3.2 0v8-6a1.6 1.6 0 1 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v8q0 6-6 6H11q-3 0-5-4l-3.6-6q-.8-3 2-2Z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
  tweezers: '<path d="m4 18 2-7L18 2l4 4-9 12-7 2 m0-4 4-4 10-8"/>',
  gate: '<path d="M2 8h20v9H2zM5 17v4M19 17v4M8 8V3h8v5M3 16l7-8m0 9 8-9m-1 9 5-6"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 2v8m-7 0h14"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.5m3 0h.5m3 0h.5m3 0h.5M6 12h.5m3 0h.5m3 0h.5m3 0h.5M8 15h8"/>',
  pad: '<path d="M8 6q-3-1-4 3l-2 7q0 5 4 2l3-3h6l3 3q4 3 4-2l-2-7q-1-4-4-3Z M6 11h4 M8 9v4 M15 12h.1M18 10h.1"/>',
  fast: '<path fill="currentColor" stroke="none" d="M2 4v16l10-8v8l11-8-11-8v8Z"/>',
  film: '<path d="M3 6h18v14H3zM3 6l17-4m-17 9h18M7 6l-3 5m9-5-3 5m9-5-3 5"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18"/>',
  star: '<path d="m12 2 2.8 6.9L22 12l-7.2 2.7L12 22l-2.9-7.3L2 12l7.1-3.1Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">' + symbols[name] + '</svg>'
export const stationBrand = `<span class="brand"><svg class="call-sign" viewBox="0 0 56 40" aria-hidden="true">
<path fill="none" stroke="currentColor" stroke-width="2.8" d="M3 20Q28-11 53 20Q28 51 3 20Z"/><circle cx="28" cy="20" r="13.2"/><path fill="#122829" d="m28 6 2.4 11.5L40 20l-9.6 2.6L28 34l-2.6-11.4L16 20l9.4-2.5Z"/></svg><span>CHANNEL 18<span>WNTV · LOCAL</span></span></span>`
export function logo(key = 'logo') {
  return `<svg class="wordmark" viewBox="0 0 620 327" role="img" aria-label="We're Not Live Yet">
  <defs>
  <linearGradient id="${key}rd" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ca2818"/><stop offset=".48" stop-color="#f94925"/><stop offset="1" stop-color="#c82015"/></linearGradient>
  <linearGradient id="${key}edge" x1="0" y1="0" x2=".13" y2="1"><stop stop-color="#fff0c4"/><stop offset=".35" stop-color="#c79152"/><stop offset=".7" stop-color="#5f3622"/><stop offset="1" stop-color="#e1af76"/></linearGradient>
  <pattern id="${key}rib" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M0 0v6" stroke="#74150e" stroke-width="1.7" opacity=".36"/></pattern>
  </defs>
  <g fill="currentColor">
  <path class="rule" d="M7 50h74M21 63h60M38 76h43M539 50h74m-74 13h60m-60 13h43"/>
  <text x="310" y="103" class="first" text-anchor="middle" textLength="422" lengthAdjust="spacingAndGlyphs">WE’RE NOT</text>
  <rect x="4" y="125" width="350" height="196" rx="16" fill="#1b1815" stroke="url(#${key}edge)" stroke-width="5"/>
  <rect x="13" y="134" width="332" height="178" rx="10" fill="url(#${key}rd)" stroke="#f57149" stroke-width="3"/>
  <rect x="13" y="134" width="332" height="178" rx="10" fill="url(#${key}rib)"/>
  <text x="179" y="294" class="big glow" text-anchor="middle" textLength="286" lengthAdjust="spacingAndGlyphs">LIVE</text>
  <text x="368" y="306" style="font:400 242px var(--display)" textLength="245" lengthAdjust="spacingAndGlyphs">YET</text>
  </g></svg>`
}
export function stamp(root = document) {
  root.querySelectorAll('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)))
  root.querySelectorAll('[data-wordmark]').forEach((n, i) => (n.innerHTML = logo('wm' + i)))
  root.querySelectorAll('[data-brand]').forEach((n) => {
    n.innerHTML = stationBrand
    // Keep the visible call sign in the accessible name, even if the artwork changes.
    if (!n.dataset.brand) return
    const action = document.createElement('span')
    action.className = 'visually-hidden'
    action.textContent = ' — ' + n.dataset.brand
    n.append(action)
  })
}
