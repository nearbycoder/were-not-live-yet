// Shared jigs for the small parts of the set. Batching by material keeps
// thousands of mouldings, rivets and bulbs down to a few draw calls.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const PI = Math.PI,
  TAU = PI * 2
export const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function random(seed = 18) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export function painted(w, h, fn, linear = false) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  fn(el.getContext('2d'), w, h)
  const t = new T.CanvasTexture(el)
  if (!linear) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function noise(grain) {
  const rng = random(587)
  const t = painted(
    512,
    512,
    (ctx, w, h) => {
      const d = ctx.createImageData(w, h)
      for (let y = 0; y < h; y++) {
        const hair = rng() * 18
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          const ring = Math.sin(y * 0.42 + Math.sin(x * 0.024 + y * 0.033) * 2 + Math.sin(x * 0.05) * 0.6)
          const c = 117 + rng() * 54 + (grain ? hair + ring * 25 + Math.sin(y * 2.9) * 13 : 0)
          d.data.set([c, c, c, 255], i)
        }
      }
      ctx.putImageData(d, 0, 0)
    },
    true
  )
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(3, 2)
  return t
}
export function setupLights(renderer, scene, thin) {
  const env = painted(512, 256, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    for (const [i, k] of [
      [0, '#426976'],
      [0.38, '#385b68'],
      [0.5, '#664327'],
      [0.7, '#231c17'],
      [1, '#110e0b']
    ])
      sky.addColorStop(i, k)
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 3 === 0 ? '#fff5cf' : i % 2 ? '#a5d6ed' : '#f79152'
      c.fillRect(15 + i * 62, 34 + (i % 4) * 15, i % 2 ? 5 : 21, 64)
    }
    c.fillStyle = '#fff8de'
    c.fillRect(50, 12, 200, 19)
    c.fillRect(325, 16, 90, 12)
  })
  env.mapping = T.EquirectangularReflectionMapping
  const generator = new T.PMREMGenerator(renderer)
  scene.environment = generator.fromEquirectangular(env).texture
  scene.environmentIntensity = 0.48
  generator.dispose()
  env.dispose()
  scene.add(new T.HemisphereLight(0xabdcfe, 0xac795f, 0.71))
  const key = new T.DirectionalLight(0xffdfac, 3.05)
  const fill = new T.DirectionalLight(0x8cddff, 1.05)
  fill.position.set(10, 6, -9)
  const rim = new T.DirectionalLight(0xff9850, 2.3)
  rim.position.set(-10, 5, -17)
  scene.add(key, key.target, fill, rim)
  key.castShadow = true
  const d = thin ? 1024 : 2048
  key.shadow.mapSize.set(d, d)
  Object.assign(key.shadow.camera, { near: 1, far: 105, left: -25, right: 25, top: 21, bottom: -21 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.025
  key.shadow.bias = -0.00016
  key.shadow.radius = 2.25
  key.shadow.intensity = 0.8
  return (x) => {
    key.target.position.set(x, 0, 0)
    key.position.set(x - 24, 42, 18)
  }
}

const tmp = new T.Object3D(),
  up = v3(0, 1, 0),
  colour = new T.Color()
export const baseColours = {
  brass: 0xc8803e,
  bronze: 0x975537,
  blue: 0x234753,
  green: 0x256065,
  ink: 0x10202a,
  red: 0xb72f25,
  cream: 0xf8d99d,
  bulb: 0xffbd60
}
const basic = (opt = {}) => new T.MeshBasicMaterial({ toneMapped: false, ...opt })
export const standard = (color, roughness = 0.56, metalness = 0.09, more = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...more })
const weakShadow = () =>
  painted(96, 96, (c, w, h) => {
    let g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, 'rgba(10,2,0,.85)')
    g.addColorStop(0.45, 'rgba(7,0,0,.49)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
export const cube = new T.BoxGeometry()
export const rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.105)
export const sphere = new T.SphereGeometry(0.5, 9, 6)
export const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const disk = new T.CylinderGeometry(0.5, 0.5, 1, 36)
const cone = new T.CylinderGeometry(0.04, 0.5, 1, 12)
const roof = new T.CylinderGeometry(0.05, 0.71, 1, 4).rotateY(PI / 4)
const half = new T.CylinderGeometry(0.5, 0.5, 1, 18, 1, false, 0, PI).rotateZ(PI / 2)
const ground = new T.PlaneGeometry().rotateX(-PI / 2)
const panel = new T.PlaneGeometry()
const geometries = { cube, rounded, sphere, cylinder, disk, cone, roof, half, ground, panel }
export class Workshop {
  constructor(parent) {
    this.parent = parent
    this.batch = new Map()
    this.points = []
    this.lamps = []
    this.materials = {
      paint: standard(0xffffff, 0.58, 0.15),
      iron: standard(0xffffff, 0.4, 0.69),
      shine: standard(0xffffff, 0.24, 0.51),
      enamel: standard(0xffffff, 0.35, 0.2),
      bulbs: basic(),
      shade: basic({ transparent: true, map: weakShadow(), depthWrite: false }),
      pool: basic({
        transparent: true,
        map: painted(96, 96, (c) => {
          const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
          g.addColorStop(0, 'rgba(255,219,147,.61)')
          g.addColorStop(0.25, 'rgba(255,190,89,.28)')
          g.addColorStop(1, 'rgba(200,101,4,0)')
          c.fillStyle = g
          c.fillRect(0, 0, 96, 96)
        }),
        blending: T.AdditiveBlending,
        depthWrite: false
      })
    }
  }
  add(type, mat, c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, quaternion = null) {
    const cell = w > 18 || d > 18 || h > 18 ? 'all' : x < 18 ? 0 : x > 54 ? 2 : 1
    const key = type + ':' + mat + ':' + cell
    if (!this.batch.has(key))
      this.batch.set(key, {
        geo: geometries[type],
        m: this.materials[mat],
        list: [],
        lit: !['shade', 'pool', 'bulbs'].includes(mat)
      })
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    if (quaternion) tmp.quaternion.copy(quaternion)
    else tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.updateMatrix()
    this.batch.get(key).list.push({ matrix: tmp.matrix.clone(), color: c })
  }
  box(x, y, z, w, h, d, c, mat = 'paint', ry = 0, rx = 0, rz = 0) {
    this.add('cube', mat, c, x, y, z, w, h, d, ry, rx, rz)
  }
  round(x, y, z, w, h, d, c, mat = 'enamel', ry = 0, rx = 0, rz = 0) {
    this.add('rounded', mat, c, x, y, z, w, h, d, ry, rx, rz)
  }
  ball(x, y, z, r, c, mat = 'paint', stretch = 1) {
    this.add('sphere', mat, c, x, y, z, r, r * stretch, r)
  }
  cyl(x, y, z, r, h, c, mat = 'iron', rx = 0, rz = 0) {
    this.add('cylinder', mat, c, x, y, z, r, h, r, 0, rx, rz)
  }
  coin(x, y, z, r, h, c, mat = 'iron', rx = 0) {
    this.add('disk', mat, c, x, y, z, r, h, r, 0, rx)
  }
  peak(x, y, z, w, h, d, c, mat = 'iron') {
    this.add('roof', mat, c, x, y, z, w, h, d)
  }
  taper(x, y, z, r, h, c, mat = 'paint') {
    this.add('cone', mat, c, x, y, z, r, h, r)
  }
  barrel(x, y, z, w, h, d, c, mat = 'iron') {
    this.add('half', mat, c, x, y, z, w, h, d)
  }
  line(a, b, r, c, mat = 'iron', square = false) {
    const vec = b.clone().sub(a)
    const q = new T.Quaternion().setFromUnitVectors(up, vec.clone().normalize())
    const mid = a.clone().lerp(b, 0.5)
    this.add(
      square ? 'cube' : 'cylinder',
      mat,
      c,
      mid.x,
      mid.y,
      mid.z,
      r,
      vec.length() + 0.006,
      r,
      0,
      0,
      0,
      q
    )
  }
  ao(x, z, w, d, y = 0.008, ry = 0) {
    this.add('ground', 'shade', 0xffffff, x, y, z, w, 1, d, ry)
  }
  pool(x, z, w, d, y = 0.015, ry = 0) {
    this.add('ground', 'pool', 0xffffff, x, y, z, w, 1, d, ry)
  }
  pane(...coordinates) {
    this.lamps.push(coordinates)
  }
  glow(x, y, z, size, color = 0xff9b47, alpha = 0.46) {
    this.points.push([x, y, z, size, color, alpha])
  }
  light(x, y, z, r, c = 0xffdf95, size = r * 8) {
    this.ball(x, y, z, r, c, 'bulbs')
    this.glow(x, y, z, size, c === 0xff3927 ? 0xff2015 : 0xff9334, 0.67)
  }
  sign(x, y, z, w, h, texture, ry = 0, rx = 0, lit = false) {
    const m = lit ? basic({ map: texture }) : standard(0xffffff, 0.59, 0.07, { map: texture })
    const sign = new T.Mesh(panel, m)
    sign.scale.set(w, h, 1)
    sign.position.set(x, y, z)
    sign.rotation.set(rx, ry, 0, 'YXZ')
    this.parent.add(sign)
    return sign
  }
  finish() {
    for (const { geo, m, list, lit } of this.batch.values()) {
      const mesh = new T.InstancedMesh(geo, m, list.length)
      list.forEach((v, i) => {
        mesh.setMatrixAt(i, v.matrix)
        mesh.setColorAt(i, colour.set(v.color))
      })
      mesh.castShadow = mesh.receiveShadow = lit
      this.parent.add(mesh)
    }
    if (this.points.length) this.parent.add(makeHalos(this.points))
    this.batch.clear()
  }
}

// Only practical bulbs contribute to the glow pass. Billboards stay
// depth tested, so a building or falling tile can eclipse a light.
export function makeHalos(points) {
  const geo = new T.BufferGeometry(),
    pos = [],
    tint = [],
    dim = []
  for (const [x, y, z, r, c, a] of points) {
    pos.push(x, y, z)
    const rgb = new T.Color(c)
    tint.push(rgb.r, rgb.g, rgb.b, a)
    dim.push(r)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(tint, 4))
  geo.setAttribute('size', new T.Float32BufferAttribute(dim, 1))
  const material = new T.ShaderMaterial({
    uniforms: { scale: { value: 500 }, pulse: { value: 1 } },
    vertexShader: `
      uniform float scale;
      attribute vec4 tint;
      attribute float size;
      varying vec4 col;
      void main(){
        col=tint;
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z+=0.16;
        gl_Position=projectionMatrix*p;
        gl_PointSize=max(1., size*projectionMatrix[1][1]*scale/gl_Position.w);
      }`,
    fragmentShader: `
      uniform float pulse;
      varying vec4 col;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        float a=pow(max(0.,1.-r),3.)+.54*exp(-r*r*56.);
        gl_FragColor=vec4(col.rgb,col.a*a*pulse);
      }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false
  })
  const halo = new T.Points(geo, material),
    size = v3()
  halo.onBeforeRender = (renderer) => {
    material.uniforms.scale.value = renderer.getDrawingBufferSize(size).y * 0.5
  }
  halo.renderOrder = 4
  return halo
}
