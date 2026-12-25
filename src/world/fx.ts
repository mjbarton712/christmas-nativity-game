import * as THREE from 'three';
import { U } from './materials';

const DOT = `float d=length(gl_PointCoord-.5);float s=smoothstep(.5,0.,d);`;

/** Drifting specks (fireflies, dust, falling light) that wrap around the camera. Runs on the GPU. */
export class Motes {
  points: THREE.Points; mat: THREE.ShaderMaterial;
  constructor(n: number, box: THREE.Vector3, color: THREE.ColorRepresentation, size: number, vel: THREE.Vector3, o: { blink?: boolean; opacity?: number } = {}) {
    const p = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([Math.random() * box.x, Math.random() * box.y, Math.random() * box.z], i * 3); r[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.time, box: { value: box }, vel: { value: vel }, c: { value: new THREE.Color(color) }, o: { value: new THREE.Vector3() }, size: { value: size * Math.min(devicePixelRatio, 2) }, a: { value: o.opacity ?? 1 } },
      vertexShader: `attribute float r;uniform vec3 box,vel,o;uniform float uTime,size;varying float k;
        void main(){vec3 p=position+vel*uTime*(.6+r*.8);p+=vec3(sin(uTime*.7+r*40.),sin(uTime*.9+r*70.),cos(uTime*.6+r*55.))*.35;
        p=mod(p-o+box*.5,box)-box*.5+o;vec3 e=abs(p-o)/(box*.5);float f=smoothstep(1.,.75,max(e.x,max(e.y,e.z)));
        k=f*${o.blink ? 'pow(.5+.5*sin(uTime*(1.+r*2.)+r*90.),3.)' : '(.5+.5*r)'};
        vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(size*(.5+r)*10./-m.z,40.);}`,
      fragmentShader: `uniform vec3 c;uniform float a;varying float k;void main(){${DOT}gl_FragColor=vec4(c*2.,s*s*k*a);}`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  center(p: THREE.Vector3) { this.mat.uniforms.o.value.copy(p); }
}

/** A pool of short-lived sparks for pickups, footsteps and landings. */
export class Sparks {
  points: THREE.Points;
  private n = 400; private i = 0; private life = new Float32Array(400); private max = new Float32Array(400);
  private vel = new Float32Array(1200); private g = new Float32Array(400);
  private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute; private siz: THREE.BufferAttribute;
  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(this.n * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(this.n * 4), 4);
    this.siz = new THREE.BufferAttribute(new Float32Array(this.n), 1);
    g.setAttribute('position', this.pos); g.setAttribute('c', this.col); g.setAttribute('s', this.siz);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: `attribute vec4 c;attribute float s;varying vec4 k;uniform float px;void main(){k=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=s*px*60./-m.z;}`,
      fragmentShader: `varying vec4 k;void main(){${DOT}gl_FragColor=vec4(k.rgb*2.,k.a*s*s);}`,
    }));
    this.points.frustumCulled = false;
  }
  emit(p: THREE.Vector3, n: number, color: THREE.ColorRepresentation, o: { speed?: number; up?: number; life?: number; size?: number; spread?: number; gravity?: number } = {}) {
    const c = new THREE.Color(color), sp = o.speed ?? 1.6;
    for (let k = 0; k < n; k++) {
      const i = (this.i = (this.i + 1) % this.n), a = Math.random() * 6.28, q = Math.random() * 2 - 1, r = Math.sqrt(1 - q * q), s = o.spread ?? 0.1;
      this.pos.setXYZ(i, p.x + (Math.random() - 0.5) * s, p.y + (Math.random() - 0.5) * s, p.z + (Math.random() - 0.5) * s);
      this.vel.set([Math.cos(a) * r * sp, q * sp + (o.up ?? 1), Math.sin(a) * r * sp], i * 3);
      this.col.setXYZW(i, c.r, c.g, c.b, 1);
      this.life[i] = this.max[i] = (o.life ?? 0.9) * (0.6 + Math.random() * 0.6);
      this.siz.setX(i, (o.size ?? 2) * (0.5 + Math.random())); this.g[i] = o.gravity ?? 1.5;
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.col.setW(i, 0); continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= this.g[i] * dt;
      this.pos.setXYZ(i, this.pos.getX(i) + this.vel[i * 3] * dt, this.pos.getY(i) + this.vel[i * 3 + 1] * dt, this.pos.getZ(i) + this.vel[i * 3 + 2] * dt);
      this.col.setW(i, Math.max(0, this.life[i] / this.max[i]));
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.siz.needsUpdate = true;
  }
}

/** Shafts of light from above, used for the angel and the stable. */
export function shaft(r0: number, r1: number, h: number, color: THREE.ColorRepresentation, power = 0.35) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, a: { value: power }, uTime: U.time },
    vertexShader: `varying vec2 u;varying float e;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(p.xyz)));gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 u;varying float e;uniform vec3 c;uniform float a,uTime;void main(){float b=.7+.3*sin(u.x*50.+uTime*.5)*sin(u.x*23.-uTime*.3);gl_FragColor=vec4(c,a*b*pow(max(e,0.),1.7)*smoothstep(0.,.35,u.y)*smoothstep(1.,.8,u.y));}`,
  });
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 48, 1, true), m);
  o.position.y = h / 2; o.frustumCulled = false;
  return { mesh: o, mat: m };
}
