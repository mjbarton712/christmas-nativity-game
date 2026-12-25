import * as THREE from 'three';
import { U } from './materials';
import { rng } from '../core/math';

const c = (h: number) => new THREE.Color(h);
export interface Mood {
  top: THREE.Color; mid: THREE.Color; low: THREE.Color; fogD: number;
  sun: THREE.Color; sunI: number; dir: THREE.Vector3; glow: THREE.Color; glowDir: THREE.Vector3;
  hSky: THREE.Color; hGround: THREE.Color; hemi: number; rim: THREE.Color; stars: number; exposure: number;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

export const MOODS = {
  dusk: { top: c(0x274a7c), mid: c(0x9a6f94), low: c(0xf0a070), fogD: 0.011, sun: c(0xffb070), sunI: 3.4, dir: v(-0.8, 0.42, 0.25), glow: c(0xff8a4a), glowDir: v(-1, 0.03, -0.75),
    hSky: c(0x8d9bd0), hGround: c(0x8a5a40), hemi: 1.25, rim: c(0xffb283), stars: 0.05, exposure: 1.0 },
  night: { top: c(0x050d26), mid: c(0x12295a), low: c(0x36558c), fogD: 0.013, sun: c(0xc3d3f8), sunI: 1.9, dir: v(-0.5, 0.8, 0.35), glow: c(0x4c6fc0), glowDir: v(0, 0.05, -1),
    hSky: c(0x7f92c8), hGround: c(0x54443f), hemi: 1.35, rim: c(0x7fa4f0), stars: 1, exposure: 1.12 },
  village: { top: c(0x060e26), mid: c(0x182a58), low: c(0x4a4f80), fogD: 0.015, sun: c(0xc0cdf2), sunI: 1.5, dir: v(-0.55, 0.8, 0.4), glow: c(0xc9875a), glowDir: v(0, -0.05, -1),
    hSky: c(0x7d8abf), hGround: c(0x6b4c3c), hemi: 1.25, rim: c(0x86a0e8), stars: 0.9, exposure: 1.15 },
  desert: { top: c(0x07102e), mid: c(0x26346e), low: c(0x8a6a94), fogD: 0.0085, sun: c(0xd0d6fa), sunI: 2.1, dir: v(-0.6, 0.62, 0.3), glow: c(0xd08a78), glowDir: v(0, 0, -1),
    hSky: c(0x8794cc), hGround: c(0x6e4a4a), hemi: 1.1, rim: c(0x9ab0f5), stars: 1, exposure: 1.1 },
  storm: { top: c(0x2a2236), mid: c(0x5c4650), low: c(0x9c7460), fogD: 0.042, sun: c(0xd8b090), sunI: 1.2, dir: v(-0.6, 0.62, 0.3), glow: c(0xe0a070), glowDir: v(0, 0.1, -1),
    hSky: c(0x8a7480), hGround: c(0x7a5444), hemi: 1.25, rim: c(0xc09a88), stars: 0.05, exposure: 1.0 },
  heaven: { top: c(0x0d1c50), mid: c(0x3a4a94), low: c(0xc9956a), fogD: 0.007, sun: c(0xffdca0), sunI: 2.9, dir: v(0.05, 0.85, -0.45), glow: c(0xc98a4a), glowDir: v(0, 0.2, -1),
    hSky: c(0xa3a2d8), hGround: c(0x7a6440), hemi: 1.25, rim: c(0xffe0a8), stars: 0.7, exposure: 1.08 },
} satisfies Record<string, Mood>;

export class Sky {
  group = new THREE.Group();
  mood: Mood;
  sun = new THREE.DirectionalLight(0xffffff, 1);
  hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  star: THREE.Mesh;
  starPower = 1;
  private dome: THREE.ShaderMaterial;
  private stars: THREE.ShaderMaterial;
  private starMat: THREE.ShaderMaterial;

  constructor(private scene: THREE.Scene, start: Mood) {
    this.mood = clone(start);
    this.dome = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: c(0) }, mid: { value: c(0) }, low: { value: c(0) }, glow: { value: c(0) }, gd: { value: v(0, 0, 1) }, stars: { value: 0 }, uTime: U.time },
      vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,glow,gd;uniform float stars,uTime;
        float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
        float fb(vec3 p){return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.13+n(p*8.7)*.07;}
        void main(){vec3 q=normalize(d);float y=max(q.y,0.);
          vec3 col=mix(low,mid,smoothstep(0.,.28,y));col=mix(col,top,smoothstep(.18,.8,y));
          float g=max(dot(q,gd),0.);col+=glow*(pow(g,5.)*.4+pow(g,28.)*.5);
          float band=exp(-pow(dot(q,normalize(vec3(.55,.42,-.5)))*2.6,2.));
          float mw=band*smoothstep(.3,.75,fb(q*5.+3.));
          col+=stars*mw*(vec3(.16,.2,.38)+vec3(.2,.1,.16)*fb(q*9.))*smoothstep(.02,.35,y);
          col+=(h(q*917.)-.5)*.006;
          gl_FragColor=vec4(col,1.);}`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), this.dome);
    dome.renderOrder = -10; dome.frustumCulled = false;

    const r = rng(7), n = 2600, p = new Float32Array(n * 3), s = new Float32Array(n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, y = r() ** 0.8, q = Math.sqrt(1 - y * y);
      p.set([Math.cos(a) * q * 380, y * 380 + 4, Math.sin(a) * q * 380], i * 3);
      s[i] = 1.1 + r() ** 9 * 5;
      const t = r();
      col.set(t < 0.2 ? [1, 0.82, 0.62] : t < 0.45 ? [0.7, 0.82, 1] : [1, 1, 1], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    g.setAttribute('col', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { a: { value: 1 }, uTime: U.time, px: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: `attribute float s;attribute vec3 col;varying vec3 k;varying float tw;uniform float uTime,px;
        void main(){k=col;tw=.65+.35*sin(uTime*(1.+fract(s*91.)*2.5)+position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=s*px*1.35;}`,
      fragmentShader: `varying vec3 k;varying float tw;uniform float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(k*1.5,a*tw*smoothstep(.5,.05,d));}`,
    });
    const pts = new THREE.Points(g, this.stars);
    pts.renderOrder = -9; pts.frustumCulled = false;

    // The star of Bethlehem.
    this.starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { a: { value: 1 }, uTime: U.time },
      vertexShader: `varying vec2 u;void main(){u=uv*2.-1.;vec4 m=modelViewMatrix*vec4(0,0,0,1);vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));m.xy+=position.xy*s;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 u;uniform float a,uTime;
        float ray(vec2 p,float w,float l){return exp(-abs(p.x)*w)*exp(-abs(p.y)*l);}
        void main(){vec2 p=u;float b=1.+.09*sin(uTime*1.9)+.05*sin(uTime*5.3);
          float d=length(p);float f=smoothstep(1.,.5,d);
          float k=.016/(d*d+.004)*.55;
          k+=ray(p,70.,3.4)*1.5*step(-1.,p.y)+ray(vec2(p.x,p.y+.0),90.,1.6)*step(p.y,0.)*.9;
          k+=ray(p.yx,80.,6.)*1.1;
          vec2 q=mat2(.707,-.707,.707,.707)*p;k+=(ray(q,95.,11.)+ray(q.yx,95.,11.))*.8;
          k+=exp(-d*5.)*.22;
          gl_FragColor=vec4(mix(vec3(1.,.82,.5),vec3(1.,.98,.92),clamp(k,0.,1.))*k*b*2.,a*f);}`,
    });
    this.star = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.starMat);
    this.star.renderOrder = -8; this.star.frustumCulled = false; this.star.visible = false;
    this.group.add(dome, pts, this.star);

    const sh = this.sun.shadow;
    this.sun.castShadow = true;
    sh.mapSize.set(2048, 2048);
    Object.assign(sh.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 });
    sh.bias = -0.0006; sh.normalBias = 0.035; sh.radius = 4;
    scene.add(this.group, this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2(0, 0.01);
    this.apply();
  }

  setStar(dir: THREE.Vector3, size = 60) {
    this.star.visible = true;
    this.star.position.copy(dir).normalize().multiplyScalar(340);
    this.star.scale.setScalar(size);
  }
  blend(a: Mood, b: Mood, t: number) {
    const m = this.mood;
    for (const k of ['top', 'mid', 'low', 'sun', 'glow', 'hSky', 'hGround', 'rim'] as const) m[k].lerpColors(a[k], b[k], t);
    for (const k of ['fogD', 'sunI', 'hemi', 'stars', 'exposure'] as const) m[k] = a[k] + (b[k] - a[k]) * t;
    m.dir.lerpVectors(a.dir, b.dir, t).normalize();
    m.glowDir.lerpVectors(a.glowDir, b.glowDir, t).normalize();
    this.apply();
  }
  apply() {
    const m = this.mood, d = this.dome.uniforms;
    d.top.value.copy(m.top); d.mid.value.copy(m.mid); d.low.value.copy(m.low);
    d.glow.value.copy(m.glow); d.gd.value.copy(m.glowDir); d.stars.value = m.stars;
    this.stars.uniforms.a.value = m.stars;
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI;
    this.hemi.color.copy(m.hSky); this.hemi.groundColor.copy(m.hGround); this.hemi.intensity = m.hemi;
    const f = this.scene.fog as THREE.FogExp2;
    f.color.copy(m.low).lerp(m.mid, 0.35); f.density = m.fogD;
    U.rim.value.copy(m.rim);
  }
  /** Keep the sky around the camera and the shadow area around the action. */
  update(cam: THREE.Vector3, focus: THREE.Vector3) {
    this.group.position.set(cam.x, 0, cam.z);
    this.starMat.uniforms.a.value = this.starPower;
    const q = 0.6; // snap, so that shadow edges do not shimmer as we move
    this.sun.target.position.set(Math.round(focus.x / q) * q, Math.round(focus.y / q) * q, Math.round(focus.z / q) * q);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.mood.dir, 45);
  }
}
const clone = (m: Mood): Mood => {
  const o: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(m)) o[k] = typeof x === 'number' ? x : (x as THREE.Color).clone();
  return o as unknown as Mood;
};
