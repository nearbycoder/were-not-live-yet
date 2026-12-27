// Page-side directions for a 30 fps gameplay capture. Only the test
// build has q. It uses the real event handlers, camera, effects, clock
// and Blood module. The directions never write to the simulation.
export function setup() {
  const q = window.q
  q.click('#mix')
  q.click('[data-toggle="captions"]')
  q.click('[data-act="close"]')
  const { app: g } = q
  const $ = (s) => document.querySelector(s)
  const smooth = (t) => ((t = Math.max(0, Math.min(t, 1))), t * t * (3 - 2 * t))
  const over = (a, b, n, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, n]
  const move = (a, b, f, buttons = 0) => q.pointer('move', ...over(a, b, buttons, smooth(f)))
  const play = async () => {
    $('#title').style.background = ''
    $('.title-card').style.visibility = $('#title-foot').style.visibility = ''
    $('#systems').style.visibility = ''
    if (g.mode === 'title') await q.start('mouse')
    q.run(0.25)
  }
  const clip = async (n, zone, idx = 0) => {
    if (g.mode === 'title') await play()
    await q.zone(zone)
    q.run(0.3)
    q.subject = n
    q.target = idx
  }
  const release = (k, i, length, arrive, tail) => {
    const pos = q.marker(i)
    if (k < arrive) {
      move([pos[0] + 144, pos[1] - 86], pos, k / Math.max(1, arrive - 1))
    } else if (k === arrive) {
      q.pointer('down', ...pos, 1)
      if (q.t.grip?.i !== i) throw Error('missed grip ' + i)
    } else if (k <= arrive + length) {
      const path = [[0, 0], ...q.t.gates[i].path]
      const p = ((k - arrive) * (path.length - 1)) / length
      const j = Math.min(path.length - 2, Math.floor(p))
      const [dx, dy] = over(path[j], path[j + 1], 1, smooth(p - j))
      if (!q.input.stroke) throw Error('lost grip during capture')
      const { x, y, scale, dir } = q.input.stroke
      q.pointer('move', x + (dx * scale) / 1000, y + (dy * scale * dir) / 1000, j % 2 ? 3 : 1)
    } else if (k === arrive + length + tail) {
      q.release()
      if (!q.t.gates[i].open) throw Error('release failed at ' + i)
    }
  }
  const fresh = async () => {
    q.click('#pause')
    q.click('[data-act="restart"]')
    q.click('[data-act="again"]')
    q.run(0.78)
  }
  const shots = [
    async (k) => {
      if (!k) {
        $('#title').style.background = 'none'
        $('.title-card').style.visibility = $('#title-foot').style.visibility = 'hidden'
        $('#systems').style.visibility = 'hidden'
      }
      q.run(0.059)
    },
    async (k) => {
      if (!k) q.click('#tour')
      q.run(0.094)
    },
    async (k) => {
      if (!k) q.click('#tour')
      q.run(0.068)
    },
    async (k) => {
      if (!k) await clip('first', 0)
      release(k, 0, 33, 25, 12)
      q.run(1 / 30)
    },
    async (k) => {
      if (!k) await clip('turn', 1)
      release(k, 7, 51, 10, 9)
      q.run(1 / 30)
    },
    async (k) => {
      if (!k) {
        await clip('rescue', 0)
        await q.lift(1)
        q.run(0.5)
        q.startHere = q.tile(10)
        q.saveHere = q.marker(1)
        q.pointer('down', ...q.startHere, 1)
        q.pointer('up')
      }
      $('#action-line').style.visibility = k < 39 ? 'hidden' : ''
      if (k < 16) move(q.startHere, q.saveHere, (k - 3) / 12)
      if (k === 15) q.pointer('down', ...q.saveHere, 1)
      if (k === 41) q.pointer('up')
      q.run(1 / 30)
      if (k === 64 && q.t.snapshot()[2] !== 1) throw Error('lost the glove save')
    },
    async (k) => {
      if (!k) {
        await q.fill(q.t.gates.map((g) => g.i).filter((i) => i !== 13))
        await clip('last', 2)
        q.run(2)
      }
      release(k, 13, 54, 8, 8)
      q.run(1 / 30)
    },
    async (k) => {
      if (!k) {
        await clip('spiral', 0)
        if (q.t.remaining) throw Error('not all gates are out')
        q.run(1.7)
        q.startHere = q.tile(0)
        q.miss = q.tile(30)
        q.collapseClock = 0
      }
      $('#action-line').style.visibility = k >= 5 && k < 91 ? 'hidden' : ''
      if (k === 5) {
        q.pointer('down', ...q.startHere, 1)
        q.pointer('up')
      }
      if (k <= 5) move([q.startHere[0] + 70, q.startHere[1] - 71], q.startHere, k / 5)
      if (k > 5 && k < 84) {
        if (k < 22) move(q.startHere, q.marker(0), (k - 5) / 17)
        else if (k < 53) move(q.marker(0), q.marker(1), (k - 22) / 31)
        else move(q.marker(1), q.miss, (k - 53) / 30)
      }
      if (k === 84) q.pointer('down', ...q.miss, 1)
      if (k === 90) q.pointer('up')
      if (k === 91) q.set.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      // Leave the ordinary camera follow enabled. Compress the long
      // unattended section into the rising snare roll.
      const target = k < 5 ? 0 : k <= 91 ? (k - 4) / 30 : 2.9 + ((24.75 - 2.9) * (k - 91)) / 54
      if (k < 5) q.run(1 / 30)
      else {
        q.run(target - q.collapseClock)
        q.collapseClock = target
      }
      if (k === 145 && q.t.snapshot()[1] !== 346) throw Error('incomplete collapse ' + q.t.snapshot())
    },
    async (k) => {
      q.run(k < 38 ? 0.0104 : k < 68 ? 0.021 : 0.041)
      if (k === 76 && q.t.remaining !== 18) throw Error('reset incomplete')
    },
    async (k) => {
      if (!k) {
        await fresh()
        await q.fill()
        q.run(2.18)
        q.set.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      }
      $('#action-line').style.visibility = k < 46 ? 'hidden' : ''
      if (k === 8) q.click('#rack')
      if (k === 33) q.click('#live')
      if (k > 38) {
        const a = q.tile(0)
        move([760, 456], a, (k - 45) / 54)
      }
      q.run(1 / 30)
    },
    async (k) => {
      if (!k) {
        q.pointer('down', ...q.tile(0), 1)
        q.pointer('up')
      }
      q.run(16.836 / 395)
      if (k === 394 && (q.state().air !== 328 || g.mode !== 'play')) throw Error('incomplete broadcast')
    }
  ]
  q.frameForFilm = async (id, k) => {
    await shots[id](k)
    return q.state()
  }
}
export const edits = [
  ['clock', 114],
  ['ferry', 60],
  ['hill', 63],
  ['gate', 90],
  ['turn', 80],
  ['glove', 65],
  ['last', 82],
  ['accident', 146],
  ['reset', 77],
  ['switch', 114],
  ['air', 395],
  ['slate', 154]
]
