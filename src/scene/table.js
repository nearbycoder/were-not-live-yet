import * as T from 'three'
import { painted, noise, PI, TAU, v3, random, standard, baseColours } from './workshop.js'
import { building, lamp, tree, mast, sedan } from './landmarks.js'
const { ink, cream, brass, bronze, blue, green, red } = baseColours

function riverSurface(scene) {
  const plane = new T.PlaneGeometry(9, 78).rotateX(-PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: 0 } },
    vertexShader: `varying vec2 coord;
      void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec2 coord;
      uniform float time,strength;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
      }
      void main(){
        vec2 p=coord*vec2(9.,50.);
        float t=time*.46;
        float n=noise(vec2(p.x*1.8+t,p.y*11.-t))*.66+noise(vec2(p.x*5.-t,p.y*15.+t))*.34;
        vec3 aqua=mix(vec3(.017,.117,.142),vec3(.12,.405,.445),n);
        float sub=max(0.,1.-abs(p.y-30.85)/2.8);
        float glint=pow(max(0.,n-.35)*1.6,5.);
        float lamps=exp(-abs(p.x-1.46+n*1.14)*2.6)+exp(-abs(p.x-7.27+n*.56)*3.2)+.44*exp(-abs(p.x-4.65+n)*2.);
        vec3 col=aqua*(.8+.2*sin(p.y*.4));
        col+=vec3(.59,.81,.94)*glint*.77;
        col+=vec3(1.,.52,.084)*lamps*(.16+glint*3.+n*n)*(.73+strength*.7);
        col*=1.-sub*.51;
        col*=.65+.35*smoothstep(0.,.12,min(coord.x,1.-coord.x));
        gl_FragColor=vec4(col,1.);
      }`
  })
  const water = new T.Mesh(plane, mat)
  water.position.set(36.25, -1.044, -25.52)
  scene.add(water)
  return mat.uniforms
}
function wood() {
  const grain = noise(true)
  const grainy = painted(1024, 512, (c, w, h) => {
    const rand = random(191),
      colors = ['#75452c', '#7d442e', '#84482c', '#77402a']
    for (let i = 0; i < 8; i++) {
      const y = i * 64
      c.fillStyle = colors[i % 4]
      c.fillRect(0, y, w, 64)
      for (let k = 0; k < 87; k++) {
        c.beginPath()
        const yy = y + rand() * 64,
          ampl = rand() * 6
        c.moveTo(0, yy)
        c.bezierCurveTo(w * 0.27, yy - ampl, w * 0.61, yy + ampl + 1, w, yy)
        c.strokeStyle = rand() > 0.49 ? 'rgba(45,12,3,.1)' : 'rgba(235,153,70,.104)'
        c.lineWidth = 0.13 + rand() * 1.61
        c.stroke()
      }
      c.fillStyle = 'rgba(35,17,15,.21)'
      c.fillRect(0, y, w, 1.35)
    }
  })
  grainy.wrapS = grainy.wrapT = T.RepeatWrapping
  grainy.repeat.set(3.1, 1.5)
  return standard(0xffffff, 0.433, 0.127, {
    map: grainy,
    bumpMap: grain,
    bumpScale: 0.019,
    roughnessMap: grain
  })
}
export function makeTable(scene, b) {
  const rng = random(452)
  b.materials.wood = wood()
  for (const [left, right] of [
    [-20, 31.75],
    [40.75, 92.3]
  ]) {
    const x = (left + right) / 2,
      w = right - left
    b.box(x, -0.635, 0, w, 1.262, 27.2, 0xcbb49f, 'wood')
    b.box(x, -1.559, 0, w, 0.74, 27.35, 0x341b13)
    b.box(x, -1.235, 0, w + 0.096, 0.11, 27.546, brass, 'iron')
    for (let sign of [-1, 1]) {
      b.box(x, -0.13, sign * 13.67, w, 0.544, 0.211, brass, 'iron')
      b.box(x, 0.01, sign * 12.14, w, 0.022, 1.847, navy)
      b.box(x, 0.022, sign * 12.934, w, 0.026, 0.056, brass, 'iron')
      b.box(x, 0.022, sign * 11.324, w, 0.026, 0.056, brass, 'iron')
      for (let j = 0; j < 16; j++) {
        const x0 = left + 1 + j * 3.29
        b.cyl(x0, 0.045, sign * 12.19, 0.302, 0.061, bronze)
        b.box(x0, 0.081, sign * 12.19, 0.2, 0.015, 0.038, ink, 'iron', rng() * PI)
        for (let k = 0; k < 7; k++) b.box(x0 + k * 0.402, 0.04, sign * 11.53, 0.026, 0.012, 0.16, cream)
      }
    }
  }
  b.box(36, -2.26, 0, 113, 0.71, 27.412, ink)
  b.box(36, -1.222, 13.62, 113, 2.207, 0.32, 0x243e3f, 'iron')
  for (let k of [-1, 1]) {
    const x0 = 36.25 + k * 4.57
    b.box(x0, -0.6, 0, 0.101, 1.202, 27.3, 0x966343)
    for (let zz = -13; zz <= 13; zz += 1.5) b.cyl(x0, 0.023, zz, 0.216, 0.12, 0xc47b3f)
  }
  b.box(29, -1.88, -23.52, 159, 1.57, 21, 0x0a2126)
  b.box(-34, -1.76, -2, 28, 0.72, 29, 0x091513)
  b.box(115, -1.76, -2, 45, 0.72, 29, 0x091513)
  // The hills beyond the set are a second, smaller scale.
  for (let i = 0; i < 43; i++) {
    const x = -35 + i * 3.417
    if (Math.abs(x - 36) < 5) continue
    const w = 2.791 + rng() * 0.624,
      h = 2.72 + rng() * 7.7
    building(
      b,
      x,
      -18.611 - rng() * 4.5,
      w,
      h,
      3.563,
      [0x1c4048, 0x183a44, 0x223842, 0x414549, 0x22535b][i % 5],
      i % 4,
      true
    )
  }
  for (let i = 0; i < 21; i++) {
    const x = -18.67 + i * 3.21
    if (Math.abs(x - 36) < 5) continue
    if (i % 2 === 0) tree(b, x, -10.92, 2.1 + rng())
    else if (i % 5 === 0 && Math.abs(x) > 7) building(b, x, -11.665, 3.296, 3.17, 2.461, green, 2)
    else lamp(b, x, -10.663, 2.293)
  }
  for (let i = 0; i < 20; i++) {
    const x = -16 + i * 5.43
    if (Math.abs(x - 36) < 4) continue
    b.box(x, 0.035, 12.195, 1.46, 0.035, 0.043, 0xcdaf79)
  }
  // Studio hardware in the margins. No live DOM UI is baked in here.
  for (let x of [-18.966, 90.298]) {
    b.box(x, 0.22, 2.35, 1.557, 0.504, 17.8, 0x142836, 'iron')
    for (let j = 0; j < 13; j++) {
      const z0 = -5.4 + j * 1.26
      b.cyl(x, 0.5, z0, 0.841, 0.11, bronze)
      b.cyl(x, 0.61, z0, 0.68, 0.201, ink)
      b.cyl(x, 0.727, z0, 0.51, 0.077, j % 3 === 0 ? 0xeb6d35 : 0x809c9b, 'enamel')
      b.box(x, 0.772, z0, 0.035, 0.035, 0.397, cream, 'iron', j * 0.17)
    }
  }
  for (let x of [-7.5, 3, 16, 26, 53, 68, 79]) {
    const z = 15.86
    b.round(x, -0.25, z, 7.5, 1.474, 3.95, ink, 'iron')
    for (let j = 0; j < 8; j++) {
      b.round(x - 3 + j * 0.853, 0.63, z - 0.68, 0.643, 0.228, 0.886, [0xdccc9c, red, 0x283637, ink][j % 4])
      b.cyl(x - 3 + j * 0.85, 0.75, z + 0.848, 0.574, 0.467, 0x47585e)
    }
  }
  mast(b, 16.64, -12, 0, 6.4)
  b.ao(16.85, -11.74, 3.3, 2.8)
  sedan(b, -8.75, 10.15, 0xbe462b, 0.055)
  const lights = riverSurface(scene)
  const haze = painted(768, 384, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, '#091618')
    gr.addColorStop(0.58, '#205566')
    gr.addColorStop(0.7, '#3a4c4d')
    gr.addColorStop(1, '#0c1717')
    c.fillStyle = gr
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 170; i++) {
      const u = rng() * w,
        v = 0.46 * h + rng() * h * 0.24,
        a = 1 + rng() * 6
      c.fillStyle = i % 3 === 0 ? '#ffc06150' : '#4d98974f'
      c.beginPath()
      c.arc(u, v, a, 0, TAU)
      c.fill()
    }
  })
  const back = new T.Mesh(
    new T.PlaneGeometry(246, 92),
    new T.MeshBasicMaterial({ map: haze, fog: false, toneMapped: false })
  )
  back.position.set(31, 15, -41)
  scene.add(back)
  return lights
}
const navy = 0x203741
