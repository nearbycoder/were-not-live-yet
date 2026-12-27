import * as T from 'three'

// The macro camera uses actual scene depth. Never blur the working
// table: the emergency rings and every leading tile must stay legible.
export class Lens {
  constructor(renderer, mobile) {
    this.renderer = renderer
    this.available = renderer.extensions.has('EXT_color_buffer_float')
    if (!this.available) return
    this.density = mobile ? 0.75 : 1
    this.target = new T.WebGLRenderTarget(2, 2, {
      type: T.HalfFloatType,
      depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType),
      samples: mobile ? 0 : 2,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter
    })
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.scene = new T.Scene()
    this.buffer = new T.Vector2()
    const mat = new T.ShaderMaterial({
      uniforms: {
        plate: { value: this.target.texture },
        depthMap: { value: this.target.depthTexture },
        plane: { value: 1 },
        limits: { value: new T.Vector2() },
        pixel: { value: new T.Vector2() },
        iris: { value: 1 }
      },
      vertexShader: `
        varying vec2 coord;
        void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader: `
        uniform sampler2D plate;
        uniform sampler2D depthMap;
        uniform float plane,iris;
        uniform vec2 limits,pixel;
        varying vec2 coord;
        float dist(vec2 pt){
          float depth=texture2D(depthMap,pt).x;
          return limits.x*limits.y/(limits.y-depth*(limits.y-limits.x));
        }
        float blurAt(float z){
          return smoothstep(.055,.575,abs(z-plane)/max(z,1.));
        }
        void main(){
          vec3 base=texture2D(plate,coord).rgb;
          float z=dist(coord);
          float radius=blurAt(z)*iris;
          vec3 sum=base;
          float weight=1.;
          // A spiral aperture on the far plane. Reject much nearer
          // samples so an in-focus lamp stays crisp against the sky.
          if(radius>.45){
            vec2 a=vec2(.707,.707);
            mat2 spin=mat2(-.737,.675,-.675,-.737);
            for(int i=0;i<${mobile ? 10 : 20};i++){
              a=spin*a;
              float f=(float(i)+.5)/${mobile ? '10.' : '20.'};
              vec2 uv=coord+a*sqrt(f)*radius*pixel;
              vec3 c=texture2D(plate,uv).rgb;
              float k=1.+min(4.,dot(c,vec3(.42,.44,.14)))*.84;
              float s=dist(uv);
              if(s<z)k*=smoothstep(.0,.12,abs(s-plane)/plane);
              sum+=c*k; weight+=k;
            }
          }
          gl_FragColor=vec4(sum/weight,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      depthTest: false,
      depthWrite: false
    })
    this.focus = mat.uniforms
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  }
  draw(scene, view) {
    const { renderer: r, target, focus } = this
    const macro = view.pose === 'title' || view.pose === 'beauty' || view.pose === 'live'
    if (!this.available || !macro) {
      r.render(scene, view.eye)
      return
    }
    const buffer = r.getDrawingBufferSize(this.buffer)
    const w = Math.max(1, Math.floor(buffer.x * this.density)),
      h = Math.max(1, Math.floor(buffer.y * this.density))
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    const d = view.eye.position.distanceTo(view.center)
    focus.plane.value = d * (view.pose === 'title' ? (view.w >= view.h ? 1.004 : 0.98) : 1)
    focus.limits.value.set(view.eye.near, view.eye.far)
    focus.pixel.value.set(1 / w, 1 / h)
    focus.iris.value = Math.min(w, h) * (view.pose === 'title' ? 0.0063 : d > 21 ? 0.0045 : 0.008)
    r.setRenderTarget(target)
    r.render(scene, view.eye)
    r.setRenderTarget(null)
    r.render(this.scene, this.camera)
  }
}
