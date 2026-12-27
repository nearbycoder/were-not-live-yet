import { R, clamp, mix, pad } from './studio.js'

const tau = Math.PI * 2
function setDensity(canvas, w, h, max = 2) {
  const d = Math.min(devicePixelRatio, max)
  canvas.width = Math.round(w * d)
  canvas.height = Math.round(h * d)
  const c = canvas.getContext('2d')
  c.setTransform(d, 0, 0, d, 0, 0)
  return c
}
function disk(c, x, y, r, fill, stroke = '', width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function line(c, coords, color, width = 1) {
  c.beginPath()
  coords.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function polygon(c, coords, fill, stroke = '', width = 1) {
  c.beginPath()
  coords.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
  c.closePath()
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function metal(c, from, to, colors) {
  const gr = c.createLinearGradient(from, 0, to, 0)
  colors.forEach((v, i) => gr.addColorStop(i / (colors.length - 1), v))
  return gr
}
function text(c, x, y, copy, size, tint, weight = '600', font = 'Barlow Condensed') {
  c.font = weight + ' ' + size + 'px "' + font + '"'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = tint
  c.fillText(copy, x, y)
}

export class SignalMap {
  constructor(canvas, table) {
    this.canvas = canvas
    this.table = table
  }
  resize() {
    const { width: w, height: h } = this.canvas.getBoundingClientRect()
    if (!w || !h) return
    this.w = w
    this.h = h
    this.c = setDensity(this.canvas, w, h, 2.5)
    const col = (w - 12) / 3
    const point = (x, z) => [6 + ((x + 18) / 36) * col, h * 0.5 + (z * (h - 10)) / 19]
    this.nodes = this.table.tiles.map((t) => point(t.x, t.z))
    this.clips = this.table.gates.map((g) => point(g.x, g.z))
    this.prev = ''
  }
  draw(zone, inspect) {
    const { w, h, c, table, nodes } = this
    if (!c) return
    const id = [
      zone,
      inspect?.i,
      table.s[R.LINKS],
      table.s[R.DOWN],
      table.s[R.FINGER],
      table.s[R.GRIP],
      table.phase
    ].join('.')
    if (this.prev === id) return
    this.prev = id
    c.clearRect(0, 0, w, h)
    c.fillStyle = 'rgba(241,193,98,.057)'
    c.fillRect((zone * w) / 3, 0, w / 3, h)
    c.lineCap = 'round'
    c.setLineDash([1, 3])
    for (let i = 1; i <= 2; i++)
      line(
        c,
        [
          [(w * i) / 3, 5],
          [(w * i) / 3, h - 5]
        ],
        '#61817d',
        0.75
      )
    c.setLineDash([])
    const paths = new Map()
    for (let i = 0; i < table.tiles.length; i++) {
      const t = table.tiles[i]
      const p = table.tiles[t.prev]
      if (!p || t.group !== p.group) continue
      const linked = inspect && (inspect.a.group === t.group || inspect.b.group === t.group)
      const color = t.fall
        ? table.phase === R.BROADCAST
          ? '#fffcc4'
          : '#ff6744'
        : inspect
          ? linked
            ? '#fff3a2'
            : '#437b71'
          : t.group === 0
            ? '#ffcd64'
            : t.run > 55
              ? '#b9fff1'
              : '#71c6ae'
      if (!paths.has(color)) paths.set(color, new Path2D())
      const path = paths.get(color)
      path.moveTo(...nodes[t.prev])
      path.lineTo(...nodes[i])
    }
    for (const [tint, path] of paths) {
      c.shadowColor = tint
      c.shadowBlur = 6
      c.strokeStyle = tint
      c.lineWidth = w > 400 ? 1.85 : 1.5
      c.stroke(path)
      c.shadowBlur = 0
    }
    for (const g of table.gates) {
      const [x, y] = this.clips[g.i]
      if (!g.open) {
        disk(c, x, y, 3.8, '#0c1c1a')
        const flash = inspect === g
        line(
          c,
          [
            [x - 1, y - 2.1],
            [x + 1, y + 2.1]
          ],
          flash ? '#fff' : '#e58b49',
          2
        )
      }
      if (g.impact > table.clock) disk(c, x, y, 3.95, '#75ffde', '#0d372f', 1.5)
      if (g === table.glove) disk(c, x, y, 3.1, '#fbf8dc', '#0c1412', 0.6)
    }
    disk(c, ...nodes[0], 2.6, '#fff5b5', '#da9029', 1)
  }
}

// These are drawn in lens coordinates. Pointer hit tests use the same
// projected handles as the reticles at every aspect ratio and zoom.
export class Glass {
  constructor(canvas, view, table) {
    this.canvas = canvas
    this.view = view
    this.table = table
    this.resize()
  }
  resize() {
    this.w = innerWidth
    this.h = innerHeight
    this.c = setDensity(this.canvas, this.w, this.h)
    this.tiny = this.h <= 525
    this.small = this.w < 630 || this.tiny
  }
  anchor(g) {
    const [x, y] = this.view.project(g.x, g.open ? 0.18 : 2.31, g.z)
    return [x, y]
  }
  marker(g) {
    const [x, y] = this.anchor(g)
    const gap = this.tiny ? 13 : this.small ? 16 : 20
    return [x, y - (g.open ? 0 : gap)]
  }
  gateNear(x, y, touch = false) {
    let distance = touch ? 25 : this.tiny ? 14 : 18,
      found = null
    for (const g of this.table.zone(this.view.zone)) {
      const [cx, cy] = this.marker(g)
      const [u, v] = this.anchor(g)
      const extra = g.open ? 0 : (touch ? 0.52 : 0.5) * this.view.scale
      const d = Math.hypot(x - cx, Math.max(cy - y, y - v - extra, 0))
      if (d < distance) {
        found = g
        distance = d
      }
    }
    return found
  }
  guide(g, at = null) {
    const [x, y] = at || this.marker(g)
    const reach = clamp(this.h * 0.198, 64, 185)
    const dir = y < reach * 1.14 + (this.tiny ? 38 : 78) && y < this.h * 0.52 ? 1 : -1
    const vertical = dir < 0 ? y - 15 : this.h - y - (this.tiny ? 61 : 117)
    const side = g.shape === 0 ? this.w : (g.shape < 0 ? x : this.w - x) - 16
    const scale = Math.max(38, Math.min(reach, vertical * 0.83, side * 1.98))
    return { x, y, dir, scale }
  }
  draw(input, t, reduced) {
    const { c, table, view } = this,
      s = table.s
    c.clearRect(0, 0, this.w, this.h)
    this.inspected = null
    if (table.phase > R.LIVE || table.phase === R.REBUILD || table.phase === R.RACK) return
    c.save()
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const pulse = reduced ? 0.45 : 0.5 + 0.5 * Math.sin(t * 4)
    if (table.phase === R.LIVE) {
      const a = table.tiles[0]
      const [x, y] = view.project(a.x, 1, a.z)
      this.ring(x, y, 24 + 3 * pulse, '#ffe990')
      this.label(Math.max(58, x), y - 48, 'PUSH GOLD', '#eab653')
      c.restore()
      return
    }
    const grip = table.grip
    const selecting = input.device === 'keys' || input.device === 'pad'
    const wave = table.phase === R.ACCIDENT
    const hover = selecting
      ? table.gates[input.index]
      : input.inBounds
        ? this.gateNear(input.x, input.y, input.device === 'touch')
        : null
    const focus = grip || hover
    if (!wave && focus && !focus.open) this.inspected = focus
    const r = this.tiny ? 10 : this.small ? 12 : 13.4
    if (wave && s[R.FRONT]) {
      for (const a of table.tiles) {
        if (!a.fall || table.clock - a.fall > 11) continue
        const [x, y] = view.project(a.x, 1.25, a.z)
        this.ring(x, y, clamp(view.scale * 0.88, 13, 35), '#ff5833')
      }
    }
    for (const g of table.zone(view.zone)) {
      if (grip?.i === g.i) continue
      const [x, y] = this.marker(g),
        [u, v] = this.anchor(g)
      const active = g === focus
      c.globalAlpha = grip ? 0.34 : 1
      if (g.open) {
        if (g.passed) continue
        const canSave = wave && g.impact > table.clock
        const size = r * (canSave ? 1.15 : 0.68)
        const color = table.glove === g ? '#fff' : canSave ? '#70ffdb' : '#86d8bb'
        if (canSave || active) this.ring(x, y, size + 4 + pulse * 2, color)
        const until = g.impact - table.clock
        if (canSave && until < 336) {
          c.beginPath()
          c.arc(x, y, size + 5, -Math.PI / 2, -Math.PI / 2 + (tau * until) / 336)
          c.strokeStyle = until < 88 ? '#ff7845' : '#fff7c0'
          c.lineWidth = 3.3
          c.stroke()
        }
        disk(c, x, y, size, '#082224ca', color, 1.55)
        if (canSave || active) text(c, x, y + 0.5, pad(g.i + 1), size * 1.08, color)
        else
          line(
            c,
            [
              [x - 3.5, y],
              [x - 0.5, y + 3],
              [x + 4, y - 3]
            ],
            color,
            1.75
          )
      } else if (!wave || active) {
        const gold = active ? '#fff5c4' : '#ffd285'
        if (active || (!s[R.CLEAR] && g.i === 0)) this.ring(x, y, r + 5 + pulse * 2, gold)
        line(
          c,
          [
            [x, y],
            [u, v + 1]
          ],
          '#180d06',
          4.5
        )
        line(
          c,
          [
            [x, y],
            [u, v + 1]
          ],
          gold,
          1.8
        )
        disk(c, x, y, r + 1.5, '#180e09')
        disk(c, x, y, r, active ? '#ffd07d' : '#173031', gold, 1.6)
        text(c, x, y + 0.5, pad(g.i + 1), r * 1.18, active ? '#1b2420' : '#ffe8ba', '800')
        disk(c, u, v + 1, 2.4, gold)
      }
      c.globalAlpha = 1
    }
    if (grip) {
      this.track(grip, input, true, pulse)
    } else if (table.glove || input.finger) {
      const [x, y] = table.glove ? this.anchor(table.glove) : [input.x, input.y]
      glove(c, x, y, this.small ? 0.62 : 1)
    } else if (!wave && focus && !focus.open && view.zone === focus.zone && input.device !== 'touch') {
      this.track(focus, input, false, pulse)
    } else if (input.device === 'mouse' && input.inBounds) {
      if (wave && !table.challenge) {
        const [x, y] = focus?.open ? this.anchor(focus) : [input.x, input.y]
        this.ring(x, y, 12, '#afffdb')
        glove(c, x + 10, y - 11, this.small ? 0.51 : 0.82)
      } else {
        const [x, y] = [input.tx, input.ty]
        pincers(c, x, y, 0.52, 0, this.small ? 0.67 : 1, 0)
        disk(c, input.x, input.y, 2.55, '#fff5df', '#182229', 1)
      }
    }
    if (grip && table.ready) {
      const point = grip.path.at(-1)
      const { x, y, scale, dir } = input.stroke
      this.label(
        clamp(x + (point[0] * scale) / 1000, 65, this.w - 65),
        clamp(y + (point[1] * scale * dir) / 1000 + dir * 32, 31, this.h - 60),
        'RELEASE',
        '#a3efc8'
      )
    }
    c.restore()
  }
  ring(x, y, r, tint) {
    const c = this.c
    disk(c, x, y, r, null, '#100e09a0', 4)
    disk(c, x, y, r, null, tint, 1.8)
  }
  label(x, y, words, tint) {
    const c = this.c
    const w = words.length * (this.small ? 7 : 8.5) + 22,
      h = this.small ? 23 : 27
    c.fillStyle = '#091e20'
    c.beginPath()
    c.roundRect(x - w / 2, y - h / 2, w, h, 4)
    c.fill()
    c.strokeStyle = tint
    c.lineWidth = 1.3
    c.stroke()
    text(c, x, y + 0.5, words, this.small ? 13 : 16, tint, '800')
  }
  track(g, input, held, pulse) {
    const { c, table } = this,
      s = table.s
    const { x, y, scale, dir } = held ? input.stroke : this.guide(g)
    const points = [
      [x, y],
      ...g.path.map(([px, py]) => [x + (px * scale) / 1000, y + (py * scale * dir) / 1000])
    ]
    const leg = held ? s[R.LEG] : 0
    const width = clamp(((g.slack + s[R.ASSIST] * 102) * scale) / 1000, 8, 27)
    const danger = held && s[R.STRESS] > 0
    const good = held && table.ready
    const tint = danger ? '#ff5539' : good ? '#86ffcb' : '#ffd47d'
    if (!held) c.globalAlpha = 0.72
    line(c, points, '#040b0edb', 2 * width + 5)
    line(c, points, danger ? '#a53923ae' : '#466361a6', 2 * width)
    line(c, points, '#172829da', 2 * width - 4)
    c.setLineDash([3, 6])
    line(c, points, '#fff0ca86', 1.6)
    c.setLineDash([])
    if (leg) line(c, points.slice(0, leg + 1), '#86f5cb', 4)
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i]
      const active = leg === i - 1
      const color = i <= leg ? '#8ef5ce' : active ? tint : '#c7c5a2'
      if (active)
        line(
          c,
          [
            [ax, ay],
            [bx, by]
          ],
          color,
          2.6
        )
      disk(c, bx, by, active ? 6.3 : 4.3, '#11272a', color, 2.1)
      if (!active) continue
      const dx = Math.sign(bx - ax),
        dy = Math.sign(by - ay)
      const tx = mix(ax, bx, 0.5 + 0.1 * pulse),
        ty = mix(ay, by, 0.5 + 0.1 * pulse)
      const len = clamp(scale * 0.058, 4, 7)
      line(
        c,
        [
          [tx - (dx + dy) * len, ty - (dy - dx) * len],
          [tx, ty],
          [tx - (dx - dy) * len, ty - (dy + dx) * len]
        ],
        color,
        3
      )
      if (held && dx && s[R.TURN] && scale > 82) {
        this.label(clamp(bx + dx * 40, 34, this.w - 34), by, 'TURN', '#ffce73')
      }
    }
    c.globalAlpha = 1
    const a = held ? s[R.WRIST_X] : 0,
      b = held ? s[R.WRIST_Y] : 0
    const px = x + (a * scale) / 1000,
      py = y + (b * scale * dir) / 1000
    if (held) {
      const height = clamp(b / 1060)
      c.save()
      c.translate(px, py + 12 + height * 41)
      c.scale(1, 0.28)
      disk(c, 0, 0, 22 + 28 * height, 'rgba(10,6,5,' + (0.55 - 0.35 * height) + ')')
      c.restore()
      if (input.device === 'mouse' || input.device === 'touch') {
        const dx = x + (input.rawX * scale) / 1000,
          dy = y + (input.rawY * scale * dir) / 1000
        line(
          c,
          [
            [dx, dy],
            [px, py]
          ],
          '#ffdfa893',
          1.8
        )
        disk(c, dx, dy, 3.2, '#fff6d2', '#2c170a', 1)
      }
    }
    const turn =
      held && leg < g.path.length && leg % 2 === 1 ? Math.sign(g.path[leg][0] - g.path[leg - 1][0]) : 0
    pincers(c, px, py, held ? 0 : 0.77, a / 560, this.small ? 0.68 : 1, turn)
    disk(c, px, py, held ? 5 : 3.5, tint, '#211b0e', 1.5)
  }
}

function pincers(c, x, y, spread, twist, scale, turn) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const edge = innerWidth - x < 143 * scale ? -1 : x < 143 * scale ? 1 : 0
  c.rotate(((edge ? edge < 0 : turn > 0) ? -0.74 : 0.65) + twist * 0.21)
  c.shadowColor = '#150a05b8'
  c.shadowBlur = 8
  c.shadowOffsetX = 4
  c.shadowOffsetY = 6
  const gap = 5 + spread * 8
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    polygon(
      c,
      [
        [gap, -2],
        [gap + 3, 0],
        [gap + 7, -16],
        [21, -54],
        [24, -156],
        [18, -160],
        [12, -143],
        [12, -73],
        [gap + 1, -24]
      ],
      metal(c, gap, 25, ['#f9f3d1', '#817c70', '#ffe0a2', '#ebf8fc', '#8699a4', '#314247']),
      '#2c2620',
      1
    )
    c.shadowColor = 'transparent'
    line(
      c,
      [
        [gap + 2, -5],
        [gap + 5, -21],
        [18, -62],
        [19, -146]
      ],
      '#ffffffb6',
      1.3
    )
    c.restore()
  }
  c.shadowColor = 'transparent'
  const shell = metal(c, -25, 25, ['#21211a', '#805738', '#f4d89c', '#9a713e', '#402f1b'])
  c.fillStyle = shell
  c.beginPath()
  c.roundRect(-24, -189, 48, 86, 7)
  c.fill()
  c.fillStyle = metal(c, -24, 24, ['#112623', '#244849', '#122521', '#0a1213'])
  c.beginPath()
  c.roundRect(-24, -179, 48, 65, 3)
  c.fill()
  for (let i = 0; i < 7; i++)
    line(
      c,
      [
        [-20, -123 - i * 7],
        [20, -123 - i * 7]
      ],
      '#ffffff38',
      1.8
    )
  disk(c, 0, -151, 11, '#132424', '#c89652', 1.4)
  text(c, 0.6, -150, '18', 15, '#ffe4b0', '800')
  c.restore()
}
function glove(c, x, y, scale) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.52)
  c.scale(scale, scale)
  c.shadowColor = '#070b0cd1'
  c.shadowBlur = 14
  c.shadowOffsetY = 5
  c.fillStyle = metal(c, -20, 102, ['#c3b99c', '#fff8db', '#f6ebcd', '#e5d4ac', '#9d927d'])
  c.beginPath()
  c.moveTo(-11, 136)
  c.bezierCurveTo(-20, 92, -59, 79, -48, 62)
  c.bezierCurveTo(-39, 48, -26, 64, -15, 73)
  c.lineTo(-16, 13)
  c.bezierCurveTo(-15, -6, 13, -7, 15, 15)
  c.lineTo(18, 57)
  c.bezierCurveTo(22, 38, 43, 41, 45, 57)
  c.bezierCurveTo(52, 44, 71, 50, 72, 64)
  c.bezierCurveTo(94, 57, 93, 89, 76, 136)
  c.closePath()
  c.fill()
  c.strokeStyle = '#8b785a'
  c.lineWidth = 1.2
  c.stroke()
  c.shadowColor = 'transparent'
  c.strokeStyle = '#77614896'
  c.lineWidth = 1.36
  c.setLineDash([2.2, 3.25])
  c.beginPath()
  c.moveTo(-9, 48)
  c.lineTo(-10, 14)
  c.quadraticCurveTo(-3, -1, 8, 10)
  c.stroke()
  c.setLineDash([])
  line(
    c,
    [
      [17, 54],
      [18, 86]
    ],
    '#8e805c80',
    2
  )
  line(
    c,
    [
      [45, 57],
      [45, 87]
    ],
    '#8e805c80',
    2
  )
  line(
    c,
    [
      [72, 64],
      [70, 89]
    ],
    '#8e805c80',
    2
  )
  for (let i = 0; i < 3; i++)
    line(
      c,
      [
        [-9, 25 + i * 3],
        [11, 23 + i * 3]
      ],
      '#a7a08a61',
      1.5
    )
  c.fillStyle = '#132c34'
  c.beginPath()
  c.roundRect(-14, 124, 95, 57, 7)
  c.fill()
  c.fillStyle = '#d03b25'
  c.fillRect(-14, 130, 95, 6)
  text(c, 33, 157, 'WNTV   18', 19, '#f7dfb3', '800')
  c.restore()
}
