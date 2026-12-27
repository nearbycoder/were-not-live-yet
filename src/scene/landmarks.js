import { PI, TAU, v3, painted, random, baseColours } from './workshop.js'
const { brass, bronze, ink, green, red, cream, bulb } = baseColours
const glass = 0xffcc75,
  porcelain = 0xf2d498,
  roof = 0x28616a,
  copper = 0xbe6c39
const navy = 0x162f39,
  coal = 0x0f1619,
  rail = 0x765647
const rng = random(227)
export function lettering(words, bg = '#152e32', fg = '#f9cc82', width = 512, height = 108) {
  return painted(width, height, (c, w, h) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.lineWidth = 3
    c.strokeStyle = fg
    c.strokeRect(5, 5, w - 10, h - 10)
    c.font = '800 ' + Math.floor(h * 0.6) + 'px "Barlow Condensed",sans-serif'
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(words, w * 0.5, h * 0.49, w * 0.9)
  })
}
function clockFace() {
  return painted(384, 384, (c, w, h) => {
    c.translate(w / 2, h / 2)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 192)
    g.addColorStop(0, '#fff3b0')
    g.addColorStop(0.83, '#ffd67d')
    g.addColorStop(1, '#f7a637')
    c.fillStyle = g
    c.fillRect(-192, -192, w, h)
    c.fillStyle = '#341907'
    c.strokeStyle = '#562409'
    c.lineWidth = 7
    c.beginPath()
    c.arc(0, 0, 174, 0, TAU)
    c.stroke()
    c.font = '800 38px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 1; i <= 12; i++) {
      const a = (i * PI) / 6
      c.fillText(i, Math.sin(a) * 126, -Math.cos(a) * 126)
    }
    for (let i = 0; i < 60; i++) {
      c.rotate(TAU / 60)
      c.fillRect(i % 5 ? -2 : -4, 150, i % 5 ? 4 : 8, i % 5 ? 9 : 19)
    }
    c.rotate(-0.91)
    c.fillRect(-9, -91, 18, 114)
    c.rotate(1.81)
    c.fillRect(-6, -143, 12, 166)
    c.beginPath()
    c.arc(0, 0, 17, 0, TAU)
    c.fill()
  })
}
export function lamp(b, x, z, h = 1.75, base = 0) {
  b.cyl(x, base + 0.14, z, 0.18, 0.28, ink)
  b.cyl(x, base + h * 0.5, z, 0.059, h, 0x314046)
  b.cyl(x, base + h - 0.17, z, 0.16, 0.08, brass)
  b.light(x, base + h, z, 0.235, 0xffeba0, 2.25)
  b.taper(x, base + h + 0.178, z, 0.33, 0.18, ink, 'iron')
  b.ball(x, base + h + 0.28, z, 0.064, brass, 'iron')
  b.pool(x, z, 2.7, 2.5, base + 0.02)
}
export function tree(b, x, z, h) {
  const r = 0.45 * h
  b.ao(x, z, h * 1.4, h)
  b.cyl(x, h * 0.28, z, 0.095 * h, h * 0.54, 0x764431, 'paint')
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4,
      d = i === 0 ? 0 : r * 0.39
    b.ball(
      x + Math.sin(a) * d,
      h * (i === 0 ? 0.84 : 0.54 + rng() * 0.18),
      z + Math.cos(a) * d,
      r * (0.76 + rng() * 0.29),
      [0x276257, 0x316354, 0x488371, 0x618261, 0x246354][i],
      'paint',
      1.22
    )
  }
}
export function person(b, x, z, h, jacket, hat = false, raised = 0, base = 0) {
  const skin = [0xa9613e, 0xc68d64, 0x935236, 0xe6b487][Math.floor(rng() * 4)]
  for (const j of [-1, 1]) {
    const k = x + 0.083 * j * h
    b.cyl(k, base + 0.21 * h, z, 0.123 * h, 0.42 * h, navy, 'paint')
    b.round(k, base + 0.04 * h, z + 0.04, 0.15 * h, 0.09 * h, 0.21 * h, coal)
    const end = v3(x + j * h * 0.22, base + h * (raised === j ? 0.96 : 0.37), z + 0.042)
    b.line(v3(k, base + 0.64 * h, z), end, 0.12 * h, jacket, 'paint')
    b.ball(end.x, end.y, end.z, 0.125 * h, skin)
  }
  b.round(x, base + 0.538 * h, z, 0.36 * h, 0.414 * h, 0.25 * h, jacket, 'paint')
  b.ball(x, base + 0.876 * h, z, 0.295 * h, skin, 'paint', 1.13)
  b.cyl(x, base + 0.997 * h, z, 0.315 * h, 0.111 * h, hat ? navy : 0x42231b, 'paint')
  if (hat) {
    b.cyl(x, base + 0.962 * h, z + 0.047, 0.379 * h, 0.043 * h, navy, 'paint')
    b.cyl(x, base + 0.994 * h, z, 0.321 * h, 0.021 * h, brass, 'iron')
  }
  for (const j of [-1, 1])
    b.ball(x + h * 0.059 * j, base + 0.882 * h, z + 0.136 * h, 0.035 * h, ink, 'paint', 1.225)
  b.ball(x, base + 0.853 * h, z + 0.15 * h, 0.046 * h, skin)
  b.round(x, base + 0.631 * h, z + 0.131 * h, 0.057 * h, 0.193 * h, 0.011 * h, 0xf2c880)
  b.ao(x, z, h * 0.75, h * 0.51, base + 0.018)
}

export function loco(b, x, z, lead = false) {
  const car = lead ? 0xaa281e : 0x8e2017
  const w = lead ? 3.97 : 4.28
  b.round(x, 0.58, z, w, 0.43, 1.26, ink, 'iron')
  b.round(x, 1.048, z, w, 0.93, 1.215, car, 'enamel')
  for (const s of [-1, 1]) {
    b.box(x, 1.03, z + s * 0.605, w - 0.13, 0.48, 0.047, cream)
    b.box(x, 0.735, z + s * 0.623, w - 0.08, 0.069, 0.032, brass, 'shine')
    for (let i = -2; i <= 2; i++) {
      b.round(
        x + i * 0.69,
        1.055,
        z + s * 0.638,
        0.47,
        0.34,
        0.05,
        lead && i < 2 ? ink : 0xffdb7d,
        lead && i < 2 ? 'paint' : 'bulbs'
      )
    }
    for (const end of [-1.55, -1.06, 1.06, 1.55]) {
      b.cyl(x + end, 0.386, z + s * 0.48, 0.445, 0.17, coal, 'iron', PI / 2)
      b.cyl(x + end, 0.386, z + s * 0.58, 0.259, 0.045, brass, 'iron', PI / 2)
    }
  }
  b.round(x, 1.532, z, w + 0.03, 0.285, 1.291, lead ? red : navy, 'iron')
  for (let i = -2; i <= 2; i++) b.round(x + i * 0.72, 1.697, z, 0.35, 0.103, 0.57, ink, 'iron')
  if (lead) {
    b.round(x + w * 0.445, 1.14, z, 0.83, 1.02, 1.23, 0xc33426, 'enamel')
    b.round(x + w * 0.544, 1.33, z, 0.12, 0.392, 0.96, 0x243d47)
    b.round(x + w * 0.553, 0.764, z, 0.12, 0.118, 1.12, 0xffd486)
    b.light(x + w * 0.566, 1.044, z, 0.26, 0xffdc78, 1.95)
    b.box(x + w * 0.517, 0.495, z, 0.4, 0.141, 1.307, 0xb78f52, 'iron')
    b.pool(x + 2.34, z, 2.01, 1.7, 0.168)
  }
}
export function station(b) {
  // Ballast, paired rails, tie plates and an articulated three-car local.
  const z = 3.514
  b.box(-0.9, 0.054, z, 26.5, 0.113, 1.69, 0x2b3130)
  for (let i = -25; i <= 25; i++) b.box(i * 0.515 - 0.9, 0.137, z, 0.169, 0.089, 1.49, rail)
  for (let s of [-1, 1]) {
    b.box(-0.9, 0.19, z + s * 0.54, 26.5, 0.112, 0.085, 0xb59b7c, 'shine')
    b.box(-0.9, 0.095, z + s * 0.854, 26.58, 0.179, 0.075, bronze, 'iron')
  }
  for (let x of [-13.8, 11.97]) {
    b.box(x, 0.38, z, 0.27, 0.48, 1.6, 0x612519)
    for (let t of [-1, 1]) b.cyl(x, 0.59, z + t * 0.42, 0.28, 0.34, ink, 'iron', 0, PI / 2)
  }
  b.box(-4, 0.149, 2.04, 18, 0.284, 0.931, 0xa49977)
  b.box(-4, 0.301, 2.4, 18, 0.025, 0.091, cream)
  for (const x of [-12.15, -8.6, -5.1, -1.45, 2.7]) lamp(b, x, 1.923, 1.4, 0.294)
  for (let i = 0; i < 10; i++)
    person(
      b,
      -11.46 + i * 1.54,
      2.12,
      0.82 + rng() * 0.08,
      [red, navy, cream, green, copper][i % 5],
      i % 3 === 0,
      i % 2 ? -1 : 0,
      0.29
    )
  person(b, -12.15, 5.05, 1.08, navy, true, 1)
  b.round(-11.62, 0.256, 5.05, 0.45, 0.456, 0.24, 0x713c26)
  b.box(-11.62, 0.32, 5.05, 0.088, 0.472, 0.251, brass)
  // Union terminal. Green copper vault, lit transom and clock.
  const x = -2.08
  b.ao(x, -3.5, 18.55, 7)
  b.round(x, 0.23, -3.56, 13.05, 0.46, 4.16, 0x533223, 'iron')
  b.box(x, 0.51, -3.56, 12.68, 0.25, 3.9, 0xb78750, 'iron')
  b.box(x, 1.578, -3.56, 12.27, 2.17, 3.33, 0x22505b)
  b.pane(x, 1.609, -1.866, 11.9, 1.75, 0.088, 0xd58d40, 0xffe6a2, 9)
  for (let i = -8; i <= 8; i++) {
    const tx = x + i * 0.712
    b.box(tx, 1.563, -1.747, 0.128, 2.08, 0.21, green, 'iron')
    b.box(tx, 1.563, -1.636, 0.054, 2.04, 0.04, brass, 'shine')
    b.box(tx, 0.738, -1.746, 0.267, 0.31, 0.29, bronze)
  }
  for (let j = -19; j <= 19; j++) {
    b.pane(x + j * 0.316, 2.509, -0.912, 0.092, 0.085, 0.083, 0x876444, 0xffdd7d, j % 3 === 0 ? 1.53 : 0)
  }
  for (let h of [1.12, 1.86, 2.496]) b.box(x, h, -1.77, 12.16, 0.071, 0.15, ink)
  b.round(x, 2.703, -3.592, 12.58, 0.191, 3.76, copper, 'iron')
  b.barrel(x, 2.811, -3.6, 11.87, 2.15, 3.47, roof, 'enamel')
  for (let i = -8; i <= 8; i++) b.barrel(x + i * 0.715, 2.811, -3.6, 0.045, 2.25, 3.5, brass, 'iron')
  b.box(x, 2.575, -1.48, 12.72, 0.174, 0.98, roof, 'iron')
  b.box(x, 2.55, -0.978, 12.77, 0.107, 0.069, brass, 'shine')
  b.sign(x + 1.07, 2.678, -0.92, 5.2, 0.937, lettering('C E N T R A L'), 0, 0, true)
  for (let i = 0; i < 4; i++) b.glow(x - 4 + i * 2.5, 1.294, -1.34, 3.67, 0xff7533, 0.28)
  const tx = x - 4.72,
    tz = -3.3
  b.box(tx, 3.066, tz, 2.17, 5.427, 2.189, 0x204959)
  for (let j of [-1, 1])
    for (let k of [-1, 1]) {
      b.box(tx + j * 1.07, 3.032, tz + k * 1.07, 0.168, 5.438, 0.168, brass, 'iron')
      b.box(tx + j * 0.868, 3.389, tz + k * 1.095, 0.079, 3.76, 0.077, copper, 'iron')
    }
  for (const y of [2.71, 3.13, 5.29, 5.651]) {
    b.round(tx, y, tz, 2.45, 0.153, 2.45, brass, 'iron')
    b.round(tx, y + 0.09, tz, 2.312, 0.099, 2.312, navy)
  }
  b.peak(tx, 6.062, tz, 2.29, 0.864, 2.29, roof)
  b.cyl(tx, 6.733, tz, 0.77, 0.646, 0xffd98d, 'bulbs')
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6
    b.cyl(tx + Math.sin(a) * 0.39, 6.78, tz + Math.cos(a) * 0.39, 0.059, 0.735, brass)
  }
  b.taper(tx, 7.427, tz, 1.228, 0.901, green, 'iron')
  b.cyl(tx, 7.993, tz, 0.055, 0.59, brass)
  b.light(tx, 8.33, tz, 0.128, 0xff3927, 1.9)
  b.coin(tx, 4.196, tz + 1.146, 1.912, 0.214, copper, 'shine', PI / 2)
  b.coin(tx, 4.196, tz + 1.274, 1.777, 0.082, ink, 'iron', PI / 2)
  const face = clockFace()
  // Circular alpha mask for the dial.
  const f = face.image.getContext('2d')
  f.setTransform(1, 0, 0, 1, 0, 0)
  f.globalCompositeOperation = 'destination-in'
  f.beginPath()
  f.arc(192, 192, 189, 0, TAU)
  f.fill()
  const dial = b.sign(tx, 4.196, tz + 1.325, 1.686, 1.686, face, 0, 0, true)
  dial.material.alphaTest = 0.2
  const east = b.sign(tx + 1.22, 4.196, tz, 1.686, 1.686, face, PI / 2, 0, true)
  east.material.alphaTest = 0.2
  b.cyl(tx + 1.128, 4.196, tz, 1.8, 0.16, brass, 'iron', 0, PI / 2)
  b.glow(tx, 4.196, tz + 1.506, 4.2, bulb, 0.49)
  for (const [x0, z0, h] of [
    [-12.4, -3.8, 2.65],
    [-10.7, -3.6, 1.94],
    [-9.66, -2.378, 2.38],
    [7.367, -3.81, 2.26],
    [9.588, -3.17, 2.793],
    [12, -3.76, 2.149],
    [13.327, -4.656, 1.849],
    [-14.67, 3, 2.17]
  ])
    tree(b, x0, z0, h)
  for (let x0 of [-15.6, -8.6, 1.58, 8.7, 14.85]) lamp(b, x0, 9.01, 2.246)
  b.sign(9.464, 1.71, 3.575, 2.3, 0.616, lettering('TRACK 18', '#14303d', '#ffe1a2', 390, 122))
  for (let d of [-1, 1]) b.cyl(9.464 + d * 0.82, 0.93, 3.513, 0.085, 1.92, ink)
}

export function sedan(b, x, z, c, ry = 0, headlights = false) {
  const at = (u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)]
  b.ao(x, z, 2.87, 1.56, 0.04, ry)
  b.round(x, 0.379, z, 1.978, 0.42, 0.87, c, 'enamel', ry)
  b.round(x, 0.696, z, 1.1, 0.39, 0.802, 0x1b3840, 'shine', ry)
  b.round(x, 0.899, z, 1.016, 0.119, 0.792, c, 'enamel', ry)
  for (const j of [-1, 1]) {
    let [hx, hz] = at(0.961, j * 0.249)
    if (headlights) b.light(hx, 0.415, hz, 0.14, glass, 0.97)
    else b.ball(hx, 0.415, hz, 0.139, glass, 'bulbs')
    for (let k of [-1, 1]) {
      const [px, pz] = at(k * 0.61, j * 0.388)
      b.ball(px, 0.249, pz, 0.396, coal, 'paint')
    }
  }
}

function bridge(b, x, z, w, arch, hue) {
  b.box(x, -0.39, z, w, 0.741, 2.91, 0x60402e)
  b.box(x, -0.053, z, w + 0.1, 0.097, 2.855, 0x6d5441)
  for (let k of [-1, 1]) {
    const edge = z + k * 1.496
    b.box(x, -0.566, edge, w, 0.159, 0.174, bronze, 'iron')
    b.box(x, -0.124, edge, w, 0.176, 0.174, hue, 'iron')
    const n = 18
    let previous
    for (let j = 0; j <= n; j++) {
      const f = j / n,
        x0 = x + w * (f - 0.5)
      const y = 0.235 + arch * Math.sin(f * PI)
      const point = v3(x0, y, edge)
      if (previous) {
        b.line(point, previous, 0.155, hue, 'iron', true)
        b.line(v3(x0, 0, edge), previous, 0.047, bronze)
      }
      if (j % 2 === 0) b.cyl(x0, y * 0.5, edge, 0.073, Math.max(0.05, y), hue)
      b.ball(x0, -0.119, edge + 0.12, 0.062, 0xc59d67, 'shine')
      if (j % 2 === 0) b.light(x0, y + 0.083, edge, 0.107, 0xffcc7e, 1.16)
      previous = point
    }
    for (let j = -10; j <= 10; j++) {
      b.pane(
        x + (j * w) / 20,
        -0.117,
        edge + k * 0.086,
        0.257,
        0.083,
        0.069,
        0x753a26,
        0xffbf66,
        j % 4 === 0 ? 0.97 : 0
      )
    }
    for (let end of [-1, 1]) {
      const x0 = x + (w / 2 - 0.6) * end
      b.box(x0, -0.563, edge, 0.43, 2.22, 0.43, bronze)
      b.box(x0, 0.532, edge, 0.569, 0.111, 0.569, brass, 'iron')
    }
  }
}
export function steamer(b, x, z) {
  b.round(x, -0.771, z, 3.19, 0.738, 1.808, 0x923224)
  b.round(x, -0.49, z, 4.869, 0.543, 1.839, navy)
  b.round(x, -0.22, z, 4.431, 0.167, 1.898, cream)
  b.round(x, 0.113, z, 3.66, 0.607, 1.41, 0xd6b879)
  b.round(x, 0.471, z, 3.842, 0.155, 1.646, 0xb6432c)
  b.round(x + 0.51, 0.796, z, 1.74, 0.548, 1.196, cream)
  b.round(x + 0.51, 1.107, z, 1.94, 0.13, 1.297, navy)
  for (let k of [-1, 1]) {
    for (let n = -3; n < 4; n++)
      b.box(x + 0.447 * n, 0.153, z + k * 0.711, 0.298, 0.254, 0.052, glass, 'bulbs')
    for (let n = 0; n < 3; n++) b.box(x + 0.11 + 0.411 * n, 0.832, z + k * 0.615, 0.316, 0.25, 0.038, ink)
    b.cyl(x - 1.101, 1.033, z + k * 0.411, 0.384, 1.279, red)
    b.cyl(x - 1.101, 1.648, z + k * 0.411, 0.416, 0.203, ink)
    b.cyl(x - 1.101, 1.388, z + k * 0.411, 0.392, 0.144, cream)
    b.light(x + 1.378, 1.207, z + k * 0.498, 0.098, k === 1 ? 0xff3927 : 0xabffd5, 1.04)
    b.line(v3(x - 1.91, 0.531, z + k * 0.79), v3(x + 0.45, 2.213, z), 0.03, 0xa8784b)
  }
  b.cyl(x + 0.45, 1.68, z, 0.05, 1.203, brass)
  b.box(x + 0.207, 2.093, z, 0.566, 0.293, 0.065, red)
  b.light(x + 0.46, 2.32, z, 0.125, glass, 1.28)
}
export function river(b) {
  bridge(b, 36, -6.2, 9.767, 2.13, 0xbc562c)
  bridge(b, 35.38, 6.2, 7.386, 0.18, 0x308387)
  for (let x of [33.43, 36.327, 38.3])
    for (let z of [5.124, 7.234]) b.cyl(x, -0.72, z, 0.326, 2.571, 0x71462b)
  b.box(38.8, -0.279, 6.202, 2.159, 0.5, 3.878, 0x724734)
  for (const k of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      b.box(38.03 + j * 0.499, -0.016, 6.211 + k * 1.281, 0.456, 0.021, 1.36, 0xa37046)
    lamp(b, 38.716, 6.21 + k * 1.43, 1.762)
  }
  for (let j = 0; j < 9; j++) {
    b.box(31.35, -0.65, 1.652 + j * 0.42, 2.8, 0.22, 0.394, j % 2 ? rail : 0x996746)
  }
  for (let j = 0; j < 4; j++) b.cyl(32.48, -0.773, 1.57 + j * 1.23, 0.194, 1.36, 0x663922)
  for (let i = 0; i < 8; i++) {
    const x = rng() * 5.55 + 33.77,
      z = -13.998 + i * 3.854
    if (Math.abs(z) < 2.41 || Math.abs(Math.abs(z) - 6.2) < 1.74) continue
    b.ball(x, -1, z, 0.354, red, 'paint', 1.42)
    b.light(x, -0.69, z, 0.092, glass, 0.753)
  }
  // Keeper's house and the ferry ticket office.
  const tx = 29.132,
    tz = 0.23
  b.ao(tx, tz, 4.888, 4.211)
  b.round(tx, 0.94, tz, 2.645, 1.887, 2.36, 0xd9a270)
  b.peak(tx, 2.375, tz, 3.072, 1.19, 2.752, 0x923426)
  b.box(tx, 1.039, 1.411, 2.152, 1.103, 0.1, navy)
  for (let i = -1; i <= 1; i++)
    b.pane(tx + i * 0.65, 1.034, 1.463, 0.458, 0.837, 0.041, 0xbe763a, 0xffdd96, 2.49)
  b.sign(tx, 1.728, 1.614, 2.56, 0.495, lettering('F E R R Y', '#823322', '#ffeab1', 358, 88))
  for (let i = 0; i < 4; i++) b.cyl(30.403, -0.391, 6.057 + i * 1.3, 0.288, 1.833, 0x835d3d)
  const x = 42.206,
    z = -2.36
  b.ao(x, z, 4.239, 3.51)
  b.cyl(x, 0.19, z, 2.213, 0.416, 0x764e2c)
  for (let i = 0; i < 5; i++)
    b.cyl(x, 0.771 + i * 0.682, z, 1.53 - i * 0.127, 0.696, i % 2 ? 0xba3526 : 0xefd8ac, 'paint')
  b.cyl(x, 3.943, z, 1.39, 0.174, navy)
  b.cyl(x, 4.309, z, 0.793, 0.632, 0xffd972, 'bulbs')
  for (let i = 0; i < 6; i++)
    b.cyl(x + 0.4 * Math.sin((i * PI) / 3), 4.311, z + 0.4 * Math.cos((i * PI) / 3), 0.045, 0.723, ink)
  b.taper(x, 4.978, z, 1.303, 0.701, red, 'iron')
  b.light(x, 5.333, z, 0.11, 0xff3927, 1.66)
  b.glow(x, 4.33, z + 0.55, 4.4, bulb, 0.794)
  for (let [a, v, h] of [
    [19, 2.62, 2.241],
    [19.422, -3.4, 2.991],
    [21, -3.15, 1.837],
    [28.447, 3.71, 1.54],
    [47.53, -3.03, 2.791],
    [48.1, 4.3, 2.091],
    [50.47, 3.58, 2.84],
    [52.23, 4, 1.823],
    [44.16, 3.48, 1.853]
  ])
    tree(b, a, v, h)
  for (let a of [20.23, 25.32, 29.75, 45.88, 51.829]) lamp(b, a, 9.43)
  for (let k = 0; k < 3; k++) person(b, 28.1 + k * 0.54, 2.611, 0.885, [green, red, copper][k], true, 1)
  sedan(b, 19.8, 7.1, 0xffbc25, 0, true)
}

export function building(b, x, z, w, h, d, body, style = 0, background = false) {
  const accent = [brass, 0x406471, 0x97654a, 0x668d8f][style % 4]
  if (!background) b.ao(x, z, w * 2.2, d * 2.3)
  b.box(x, h / 2, z, w, h, d, body)
  b.box(x, 0.421, z, w + 0.256, 0.842, d + 0.256, navy)
  b.box(x, 0.823, z, w + 0.359, 0.142, d + 0.358, accent, 'iron')
  b.box(x, h - 0.24, z, w + 0.167, 0.102, d + 0.167, accent, 'iron')
  b.box(x, h + 0.085, z, w + 0.211, 0.17, d + 0.21, navy)
  b.box(x, h + 0.192, z, w + 0.303, 0.071, d + 0.303, accent, 'iron')
  const floors = Math.max(1, Math.floor((h - 1.1) / 0.684))
  const windows = Math.max(2, Math.round(w / 0.662))
  for (let j = 0; j < windows; j++) {
    const u = x + w * ((j + 0.5) / windows - 0.5)
    if (j > 0 && style !== 2)
      b.box(u - (w / windows) * 0.47, (h + 0.765) / 2, z + d * 0.51, 0.086, h - 0.707, 0.104, accent, 'iron')
    for (let i = 0; i < floors; i++) {
      const y = 1.243 + ((h - 1.451) * (i + 0.13)) / floors
      const c = rng()
      const off = c > 0.688 ? (c > 0.89 ? 0xf8c984 : 0xc7844a) : 0x14313d
      const on = c > 0.89 ? 0xfff2bd : c < 0.16 ? 0x8adddf : c < 0.52 ? 0xffaf43 : 0xffd379
      if (background && x < 47)
        b.box(
          u,
          y,
          z + d * 0.5 + 0.009,
          (w / windows) * 0.53,
          style === 1 ? 0.394 : 0.311,
          0.027,
          off,
          'bulbs'
        )
      else
        b.pane(
          u,
          y,
          z + d * 0.5 + 0.009,
          (w / windows) * 0.53,
          style === 1 ? 0.394 : 0.311,
          0.027,
          off,
          on,
          c < 0.18 ? 1.941 : 0
        )
    }
  }
  if (!background) {
    for (let i = 0; i < 3; i++)
      for (const side of [-1, 1]) {
        for (let j = 0; j < floors; j++) {
          const lit = rng() > 0.584
          b.pane(
            x + (w / 2 + 0.016) * side,
            1.263 + (j * (h - 1.333)) / floors,
            z + d * 0.312 * (i - 1),
            0.055,
            0.312,
            d * 0.157,
            lit ? 0xb77b43 : navy,
            lit ? 0xffcc6d : 0xf68935
          )
        }
      }
    for (const side of [-1, 1])
      b.box(x + w * 0.494 * side, (h + 0.816) / 2, z + d * 0.502, 0.125, h - 0.77, 0.127, accent, 'iron')
    b.box(x, 0.53, z + d * 0.5 + 0.064, 0.689, 0.791, 0.049, glass, 'bulbs')
    b.box(x, 1.009, z + d * 0.5 + 0.194, 1.061, 0.09, 0.466, accent, 'iron')
    b.glow(x, 0.571, z + d * 0.5 + 0.36, 1.84, 0xffae57, 0.47)
    const marquee = [0xff9a38, 0x81ffdf, 0xff6131, 0xffd172][style % 4]
    b.pane(x, h + 0.094, z + d * 0.5 + 0.116, w + 0.202, 0.066, 0.058, 0x4a3821, marquee, 4.556)
    for (const side of [-1, 1]) {
      b.pane(x + side * (w * 0.5 + 0.11), h + 0.108, z, 0.062, 0.072, d + 0.29, 0x4a3821, marquee)
      if (h > 4) {
        b.pane(
          x + side * w * 0.494,
          h * 0.5 + 0.37,
          z + d * 0.5 + 0.112,
          0.054,
          h - 0.98,
          0.058,
          0x474030,
          marquee,
          2.992
        )
        b.pane(x + side * w * 0.421, h + 0.217, z + d * 0.49, 0.18, 0.185, 0.172, 0x98836f, 0xffe28b, 2.786)
      }
    }
  }
  if (style === 0 || style === 3) {
    b.box(x, h + 0.623, z, w * 0.802, 0.88, d * 0.755, body)
    b.box(x, h + 1.085, z, w * 0.857, 0.156, d * 0.81, accent, 'iron')
    b.box(x, h + 1.424, z, w * 0.518, 0.592, d * 0.529, navy)
    if (style === 3) {
      b.peak(x, h + 2.051, z, w * 0.56, 0.741, d * 0.55, accent)
      b.cyl(x, h + 2.883, z, 0.062, 1.163, brass)
      b.light(x, h + 3.506, z, 0.122, 0xff3927, 1.57)
    }
  } else {
    b.box(x + 0.23, h + 0.407, z, 0.84, 0.398, 0.738, body)
    b.cyl(x - 0.37, h + 0.506, z + 0.07, 0.356, 0.496, ink)
  }
}
export function mast(b, x, z, y, h) {
  for (let side of [-1, 1]) {
    b.line(v3(x + side * h * 0.167, y, z), v3(x, y + h, z), 0.132, red)
    b.line(v3(x, y, z + side * h * 0.167), v3(x, y + h, z), 0.123, 0x7d4e36)
    for (let i = 0; i < 8; i++) {
      const t = i / 8
      b.line(
        v3(x + side * h * 0.167 * (1 - t), y + h * t, z),
        v3(x - side * h * 0.167 * (0.875 - t), y + h * (t + 0.125), z),
        0.061,
        i % 2 === 0 ? red : cream
      )
    }
  }
  b.cyl(x, y + h, z, 0.106, h * 0.33, 0xf0bc6a)
  b.light(x, y + h * 1.17, z, 0.189, 0xff3927, 3.32)
  for (let j of [2, 5, 7]) b.cyl(x, y + (j * h) / 8, z, (9 - j) * 0.196, 0.117, brass)
}
export function skyline(b) {
  const all = [
    [61.53, -3.94, 2.424, 2.8, 2.373, 0x783e26, 1],
    [64.721, -3.847, 2.471, 2.52, 2.579, 0x215360, 0],
    [68.196, -2.558, 2.536, 3.24, 2.282, 0x935034, 2],
    [71.643, -2.387, 2.747, 3.55, 2.421, 0x214652, 1],
    [75.468, -2.628, 2.614, 3.751, 2.695, 0x456777, 1],
    [79.491, -3.226, 2.572, 2.327, 2.393, 0x8d5038, 0],
    [82.672, -4.314, 2.715, 3.112, 2.641, 0x264751, 2],
    [65.96, 3.258, 2.362, 1.673, 2.118, 0x5b3325, 1],
    [70.625, 4.327, 2.583, 2.125, 2.123, 0x295265, 1],
    [75.412, 4.104, 2.363, 2.693, 2.163, 0x8e4e38, 2],
    [79.526, 3.586, 2.432, 1.643, 2.102, 0x346463, 1],
    [82.883, 2.672, 2.384, 2.125, 2.681, 0x82412a, 2]
  ]
  for (const a of all) building(b, ...a)
  for (let i = 0; i < 6; i++)
    building(
      b,
      56 + i * 5.897,
      -11.67,
      3.4 + rng(),
      5.69 + rng() * 4.5,
      3.321,
      [navy, 0x863a27, green][i % 3],
      [3, 0, 2, 3, 0, 3][i]
    )
  b.sign(71.64, 2.48, -1.031, 1.796, 1.434, lettering('18', '#b82318', '#fff3dd', 200, 174), 0, 0, true)
  b.box(87.866, 1.391, -11.782, 4.655, 2.763, 4.037, navy)
  b.box(87.866, 2.822, -11.782, 4.871, 0.156, 4.292, copper, 'iron')
  b.sign(87.866, 1.617, -9.757, 4.148, 0.91, lettering('W N T V'), 0, 0, true)
  mast(b, 87.866, -11.782, 2.875, 8.45)
  for (let k = 0; k < 9; k++) {
    const y = 3.28 + k
    const r = (9 - k) * 0.14
    for (const u of [-1, 1])
      b.pane(87.866 + u * r, y, -11.71, 0.113, 0.155, 0.127, 0xac4728, k % 2 ? 0xff3216 : 0xffe48c, 2.21)
  }
  for (let x0 of [55.2, 58.7, 64.59, 69.727, 75.245, 81.83, 87.46]) lamp(b, x0, 9.59, 2.202)
  for (let [x, z] of [
    [58.47, 2.313],
    [63, 2.552],
    [68.467, 3.549],
    [73.17, 3.7],
    [85.544, -3.163],
    [55.391, 2.154]
  ])
    tree(b, x, z, 1.936)
  sedan(b, 61.322, 2.115, 0xc5371f, 0.12, true)
  sedan(b, 78.24, 9.735, 0xe4ad36, -0.095, true)
  sedan(b, 56.53, -5.495, 0x1c6870, PI * 0.5, true)
  for (let i = 0; i < 4; i++)
    person(b, 72.247 + i * 0.465, 9.174, 0.841, [red, copper, cream, green][i], true, -1)
}
