import * as THREE from 'three';
import { Sculpt, cached } from '../core/sculpt';
import { MAT } from '../world/materials';
import { clamp, damp, dampAngle, lerp } from '../core/math';
import { Kit } from '../world/kit';

export type Kind = 'sheep' | 'lamb' | 'donkey' | 'camel' | 'ox';
interface Spec { body: () => THREE.BufferGeometry; head: () => THREE.BufferGeometry; neck: [number, number, number]; legs: [number, number, number, number]; legC: number; hoof: number; eye: [number, number, number, number]; stride: number; seat: number; wool?: boolean }

const fleece = (r: number) => (x: number, y: number, z: number) => Math.sin(x * 27 + y * 6) * Math.sin(y * 25 + z * 8) * Math.sin(z * 26 + x * 7) * r;
const sheepBody = (s: Sculpt, wool: number) => {
  const f = fleece(0.028);
  s.fn((x, y, z) => (Math.hypot(x / 0.27, (y - 0.52) / 0.25, z / 0.38) - 1) * 0.24 + f(x, y, z), [-0.34, 0.22, -0.46], [0.34, 0.84, 0.46], wool, 0.05);
  return s.fn((x, y, z) => Math.hypot(x, y - 0.56, z + 0.42) - 0.075 + f(x, y, z), [-0.12, 0.44, -0.54], [0.12, 0.68, -0.3], wool, 0.06);
};
const SPECS: Record<Kind, Spec> = {
  sheep: {
    wool: true, neck: [0, 0.62, 0.32], legs: [0.13, 0.2, 0.32, 0.036], legC: 0x4a3a34, hoof: 0x2a2020, eye: [0.075, 0.1, 0.13, 0.019], stride: 11, seat: 0.7,
    body: () => sheepBody(new Sculpt(), 0xf3e8d4).paint((_x, y, _z, c) => c.multiplyScalar(lerp(0.75, 1.08, clamp((y - 0.28) / 0.4)))).build(0.028),
    head: () => { const f = fleece(0.02), s = new Sculpt(); s.ell([0, 0.08, 0.08], [0.1, 0.115, 0.13], 0x4f3e38, 0.03).ell([0, 0.03, 0.2], [0.066, 0.062, 0.08], 0x5d4a42, 0.05);
      for (const q of [-1, 1]) s.ell([q * 0.14, 0.1, 0.03], [0.075, 0.026, 0.04], 0x55433b, 0.02, 0, q * -0.35);
      return s.fn((x, y, z) => (Math.hypot(x / 0.12, (y - 0.17) / 0.085, (z - 0.01) / 0.12) - 1) * 0.09 + f(x, y, z), [-0.17, 0.05, -0.15], [0.17, 0.3, 0.17], 0xf3e8d4, 0.02).build(0.018); },
  },
  lamb: {
    wool: true, neck: [0, 0.62, 0.3], legs: [0.12, 0.18, 0.34, 0.032], legC: 0xefe3d0, hoof: 0x6b564a, eye: [0.08, 0.1, 0.14, 0.024], stride: 14, seat: 0.7,
    body: () => sheepBody(new Sculpt(), 0xfffaf0).build(0.028),
    head: () => { const f = fleece(0.018), s = new Sculpt(); s.ell([0, 0.08, 0.08], [0.115, 0.125, 0.13], 0xf6e6d2, 0.03).ell([0, 0.035, 0.19], [0.066, 0.058, 0.07], 0xf3d8c4, 0.05).ell([0, 0.055, 0.25], [0.025, 0.018, 0.018], 0xd98c7c, 0.01);
      for (const q of [-1, 1]) s.ell([q * 0.15, 0.1, 0.02], [0.085, 0.03, 0.045], 0xf0cdb8, 0.02, 0, q * 0.3);
      return s.fn((x, y, z) => (Math.hypot(x / 0.12, (y - 0.18) / 0.08, z / 0.12) - 1) * 0.09 + f(x, y, z), [-0.17, 0.05, -0.15], [0.17, 0.3, 0.17], 0xfffaf0, 0.02).build(0.018); },
  },
  donkey: {
    neck: [0, 1.0, 0.5], legs: [0.16, 0.42, 0.62, 0.058], legC: 0x8b8078, hoof: 0x3a302c, eye: [0.098, 0.36, 0.32, 0.026], stride: 7.5, seat: 1.13,
    body: () => new Sculpt().ell([0, 0.84, 0], [0.25, 0.26, 0.55], 0x8f847c, 0.05).ell([0, 0.86, 0.36], [0.22, 0.25, 0.24], 0x8f847c, 0.1).ell([0, 0.88, -0.36], [0.24, 0.25, 0.24], 0x8f847c, 0.1).ell([0, 0.68, 0], [0.2, 0.16, 0.42], 0xd9cdbd, 0.08)
      .ell([-0.14, 0.72, 0.42], [0.1, 0.2, 0.14], 0x8f847c, 0.08).ell([0.14, 0.72, 0.42], [0.1, 0.2, 0.14], 0x8f847c, 0.08).ell([-0.15, 0.73, -0.42], [0.11, 0.22, 0.17], 0x8f847c, 0.08).ell([0.15, 0.73, -0.42], [0.11, 0.22, 0.17], 0x8f847c, 0.08)
      .cap([0, 0.95, -0.55], [0, 0.5, -0.66], 0.026, 0.02, 0x7d726b, 0.03).ell([0, 0.42, -0.665], [0.045, 0.1, 0.045], 0x3d332f, 0.02).paint((x, y, z, c) => { if (y > 1.0 && Math.abs(x) < 0.03) c.multiplyScalar(0.45); if (Math.abs(z - 0.32) < 0.025 && y > 0.8) c.multiplyScalar(0.6); }).build(0.032),
    head: () => { const s = new Sculpt(); s.cap([0, -0.12, -0.08], [0, 0.3, 0.16], 0.16, 0.115, 0x8f847c, 0.05).ell([0, 0.36, 0.24], [0.115, 0.13, 0.16], 0x8f847c, 0.06).cap([0, 0.33, 0.3], [0, 0.2, 0.48], 0.095, 0.078, 0x978c83, 0.06).ell([0, 0.185, 0.51], [0.082, 0.074, 0.07], 0xe9dfd0, 0.04);
      for (const q of [-1, 1]) s.cap([q * 0.065, 0.45, 0.16], [q * 0.125, 0.74, 0.12], 0.038, 0.024, 0x857a72, 0.03).ell([q * 0.03, 0.2, 0.575], [0.013, 0.016, 0.012], 0x3a302c, 0.005);
      return s.fn((x, y, z) => { const t = clamp((y + 0.1) / 0.6); return Math.hypot(x, z - lerp(-0.23, 0.12, t) ) - 0.04 - Math.sin(y * 60) * 0.006 + Math.max(0, y - 0.55) + Math.max(0, -0.1 - y); }, [-0.06, -0.12, -0.3], [0.06, 0.58, 0.18], 0x3d332f, 0.02).build(0.024); },
  },
  ox: {
    neck: [0, 0.98, 0.6], legs: [0.21, 0.45, 0.5, 0.08], legC: 0x8a4f32, hoof: 0x33241e, eye: [0.15, 0.13, 0.2, 0.028], stride: 6, seat: 1.3,
    body: () => new Sculpt().ell([0, 0.86, 0], [0.36, 0.36, 0.68], 0x99593a, 0.05).ell([0, 0.98, 0.42], [0.31, 0.33, 0.3], 0x99593a, 0.14).ell([0, 0.62, 0.05], [0.26, 0.18, 0.5], 0xc89a78, 0.08).ell([-0.2, 0.64, 0.45], [0.14, 0.24, 0.17], 0x99593a, 0.1).ell([0.2, 0.64, 0.45], [0.14, 0.24, 0.17], 0x99593a, 0.1).ell([-0.21, 0.66, -0.45], [0.15, 0.27, 0.2], 0x99593a, 0.1).ell([0.21, 0.66, -0.45], [0.15, 0.27, 0.2], 0x99593a, 0.1).cap([0, 1.02, -0.66], [0, 0.45, -0.76], 0.03, 0.02, 0x8a4f32, 0.03).ell([0, 0.38, -0.765], [0.05, 0.1, 0.05], 0x3a261d, 0.02).build(0.042),
    head: () => { const s = new Sculpt(); s.cap([0, -0.08, -0.14], [0, 0.06, 0.08], 0.21, 0.17, 0x99593a, 0.05).ell([0, 0.09, 0.17], [0.17, 0.18, 0.2], 0x99593a, 0.06).cap([0, 0.03, 0.24], [0, -0.06, 0.38], 0.125, 0.115, 0xb87a58, 0.07).ell([0, -0.08, 0.44], [0.12, 0.09, 0.07], 0xe3b79c, 0.04);
      for (const q of [-1, 1]) s.cap([q * 0.13, 0.22, 0.12], [q * 0.29, 0.29, 0.13], 0.042, 0.032, 0xe8dabd, 0.015).cap([q * 0.29, 0.29, 0.13], [q * 0.33, 0.43, 0.15], 0.032, 0.012, 0xf3ead6, 0.02).ell([q * 0.24, 0.12, 0.08], [0.1, 0.045, 0.06], 0x8a4f32, 0.02).ell([q * 0.045, -0.06, 0.505], [0.017, 0.02, 0.012], 0x4a2a20, 0.005);
      return s.ell([0, 0.25, 0.18], [0.09, 0.06, 0.08], 0x7a3f26, 0.03).build(0.028); },
  },
  camel: {
    neck: [0, 1.34, 0.72], legs: [0.2, 0.5, 1.06, 0.07], legC: 0xc49a68, hoof: 0x7a5a3c, eye: [0.098, 0.74, 0.74, 0.03], stride: 5.6, seat: 1.92,
    body: () => new Sculpt().ell([0, 1.33, 0], [0.33, 0.34, 0.72], 0xcfa572, 0.05).ell([0, 1.68, -0.04], [0.21, 0.28, 0.33], 0xc2935e, 0.2).ell([0, 1.28, 0.5], [0.27, 0.3, 0.3], 0xcfa572, 0.12).ell([-0.19, 1.14, 0.5], [0.13, 0.27, 0.16], 0xcfa572, 0.1).ell([0.19, 1.14, 0.5], [0.13, 0.27, 0.16], 0xcfa572, 0.1).ell([-0.2, 1.16, -0.5], [0.15, 0.32, 0.2], 0xcfa572, 0.1).ell([0.2, 1.16, -0.5], [0.15, 0.32, 0.2], 0xcfa572, 0.1).cap([0, 1.4, -0.7], [0, 0.95, -0.82], 0.03, 0.022, 0xb98a58, 0.03).ell([0, 0.9, -0.825], [0.045, 0.09, 0.045], 0x7a5a3c, 0.02).build(0.044),
    head: () => { const s = new Sculpt(); s.cap([0, -0.08, -0.1], [0, -0.06, 0.24], 0.2, 0.145, 0xcfa572, 0.08).cap([0, -0.06, 0.24], [0, 0.32, 0.46], 0.145, 0.11, 0xcfa572, 0.08).cap([0, 0.32, 0.46], [0, 0.66, 0.5], 0.11, 0.1, 0xcfa572, 0.08).ell([0, 0.72, 0.62], [0.118, 0.115, 0.18], 0xcfa572, 0.07).cap([0, 0.7, 0.74], [0, 0.64, 0.88], 0.084, 0.076, 0xdab685, 0.05);
      for (const q of [-1, 1]) s.ell([q * 0.105, 0.83, 0.48], [0.03, 0.07, 0.035], 0xb98a58, 0.02).ell([q * 0.03, 0.69, 0.945], [0.016, 0.012, 0.01], 0x5b3f2a, 0.005);
      return s.ell([0, 0.84, 0.54], [0.08, 0.055, 0.1], 0x9c7040, 0.03).build(0.03); },
  },
};

export class Animal {
  root = new THREE.Group(); body = new THREE.Group(); head = new THREE.Group(); seat = new THREE.Group();
  heading = 0; speed = 0; graze = 0; air = 0;
  private legs: THREE.Group[] = []; private phase = Math.random() * 6; private t = Math.random() * 9; private g = 0; private spec: Spec;
  onStep?: () => void;
  constructor(public kind: Kind, o: { scale?: number; blanket?: number } = {}) {
    const s = (this.spec = SPECS[kind]), m = s.wool ? MAT.wool : MAT.figure;
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material = m) => { const q = new THREE.Mesh(g, mat); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    add(this.body, cached('ab' + kind, s.body)); add(this.head, cached('ah' + kind, s.head));
    this.head.position.set(...s.neck);
    const [ex, ey, ez, er] = s.eye;
    for (const q of [-1, 1]) { const e = add(this.head, new THREE.SphereGeometry(er, 12, 8), MAT.eye); e.position.set(q * ex, ey, ez); const g = add(this.head, new THREE.SphereGeometry(er * 0.3, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.position.set(q * (ex + er * 0.7), ey + er * 0.45, ez + er * 0.6); g.castShadow = false; }
    this.body.add(this.head, this.seat); this.seat.position.y = s.seat;
    const [lx, lz, h, r] = s.legs;
    const lg = cached('al' + kind, () => new Sculpt().cap([0, 0.05, 0], [0, -h * 0.5, 0.01], r * 1.35, r, s.legC, 0.04).cap([0, -h * 0.5, 0.01], [0, -h + r, 0], r, r * 0.9, s.legC, 0.03).ell([0, -h + r * 0.6, 0.012], [r * 1.2, r * 0.85, r * 1.35], s.hoof, 0.01).build(Math.max(0.016, r * 0.36)));
    for (const z of [1, -1]) for (const x of [-1, 1]) { const g = new THREE.Group(); g.position.set(x * lx, h, z * lz); add(g, lg); this.legs.push(g); this.root.add(g); }
    if (o.blanket !== undefined) this.saddle(o.blanket);
    this.root.add(this.body); this.root.scale.setScalar(o.scale ?? 1);
  }
  private saddle(color: number) {
    const camel = this.kind === 'camel', c = new THREE.Color(color), k = new Kit(), w = camel ? 0.36 : 0.275, y = camel ? 1.42 : 0.87, L = camel ? 0.92 : 0.6, H = camel ? 0.62 : 0.4;
    const h = H * (camel ? 0.98 : 0.72);
    k.add(drape(w, h, L), c, [0, y, 0]);
    for (const z of [-1, 1]) k.add(drape(w + 0.008, h + 0.008, 0.06), 0xf0c468, [0, y, z * (L / 2 - 0.06)]);
    for (const q of [-1, 1]) for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.026, 0.11, 6), i % 2 ? 0xf0c468 : 0xe9dcc0, [q * w * 0.93, y - H * (camel ? 0.42 : 0.36), -L / 2 + 0.08 + (i * (L - 0.16)) / 5]);
    if (camel) k.box([0.42, 0.14, 0.42], 0x7d3a2c, [0, 1.98, -0.04], [0, 0, 0], 0.06).box([0.4, 0.2, 0.07], 0x8a5a36, [0, 2.06, -0.26], [-0.2, 0, 0], 0.03);
    const m = k.mesh(MAT.figure); (m.material as THREE.Material) = blanketMat; this.body.add(m);
  }
  get pos() { return this.root.position; }
  snap(x: number, y: number, z: number, h = 0) { this.pos.set(x, y, z); this.heading = this.root.rotation.y = h; return this; }
  update(dt: number) {
    this.t += dt;
    const s = this.spec, mv = clamp(this.speed / (this.kind === 'camel' ? 5 : 2.6)), run = clamp((this.speed - 6) / 6), was = Math.sin(this.phase);
    this.phase += dt * s.stride * (0.55 + this.speed * (this.kind === 'camel' ? 0.09 : 0.22)) * (mv > 0.03 ? 1 : 0);
    if (mv > 0.1 && was * Math.sin(this.phase) < 0) this.onStep?.();
    this.root.rotation.y = dampAngle(this.root.rotation.y, this.heading, 7, dt);
    this.legs.forEach((l, i) => {
      const walk = [0, Math.PI, Math.PI, 0][i], gal = [0, 0.5, 2.8, 3.3][i];
      l.rotation.x = this.air > 0 ? (i < 2 ? -0.8 : 0.8) : Math.sin(this.phase + lerp(walk, gal, run)) * (0.42 + run * 0.32) * mv;
    });
    this.body.position.y = Math.abs(Math.sin(this.phase)) * (0.03 + run * 0.1) * mv;
    this.body.rotation.x = Math.sin(this.phase + 0.8) * (0.012 + run * 0.06) * mv;
    this.body.rotation.z = Math.sin(this.phase) * 0.022 * mv * (1 - run);
    this.g = damp(this.g, this.graze * (1 - mv), 2.5, dt);
    this.head.rotation.x = this.g * (this.kind === 'sheep' || this.kind === 'lamb' ? 1.05 : 0.7) + Math.sin(this.phase * 2) * 0.06 * mv + Math.sin(this.t * 0.8) * 0.04 + (this.g > 0.5 ? Math.sin(this.t * 9) * 0.03 : 0);
    this.head.rotation.y = Math.sin(this.t * 0.37) * 0.2 * (1 - mv);
    this.head.position.y = s.neck[1] - this.g * (s.wool ? 0.16 : 0.05);
  }
}
/** A sheet of cloth curved over an animal's back. */
function drape(w: number, h: number, L: number) {
  const g = new THREE.PlaneGeometry(1, L, 28, 6).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * 3.9;
    p.setXYZ(i, Math.sin(a) * w, Math.cos(a) * h, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}
const blanketMat = MAT.figure.clone();
blanketMat.onBeforeCompile = MAT.figure.onBeforeCompile; blanketMat.customProgramCacheKey = MAT.figure.customProgramCacheKey; blanketMat.side = THREE.DoubleSide;
