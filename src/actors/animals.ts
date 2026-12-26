import * as THREE from 'three';
import { Sculpt, cached } from '../core/sculpt';
import { MAT } from '../world/materials';
import { clamp, damp, dampAngle, lerp } from '../core/math';
import { Kit } from '../world/kit';

export type Kind = 'sheep' | 'lamb' | 'donkey' | 'camel' | 'ox';
interface Spec { body: () => THREE.BufferGeometry; head: () => THREE.BufferGeometry; neck: [number, number, number]; legs: [number, number, number, number]; legC: number; hoof: number; eye: [number, number, number, number]; stride: number; seat: number; wool?: boolean; knees?: boolean }

const fleece = (r: number) => (x: number, y: number, z: number) => Math.sin(x * 27 + y * 6) * Math.sin(y * 25 + z * 8) * Math.sin(z * 26 + x * 7) * r;
const sheepBody = (s: Sculpt, wool: number) => {
  const f = fleece(0.028);
  s.fn((x, y, z) => (Math.hypot(x / 0.27, (y - 0.52) / 0.25, z / 0.38) - 1) * 0.24 + f(x, y, z), [-0.34, 0.22, -0.46], [0.34, 0.84, 0.46], wool, 0.05);
  return s.fn((x, y, z) => Math.hypot(x, y - 0.56, z + 0.42) - 0.075 + f(x, y, z), [-0.12, 0.44, -0.54], [0.12, 0.68, -0.3], wool, 0.06);
};
const BLUSH = new THREE.Color(0xe88f80);
const SPECS: Record<Kind, Spec> = {
  sheep: {
    wool: true, neck: [0, 0.62, 0.32], legs: [0.13, 0.2, 0.32, 0.036], legC: 0x4a3a34, hoof: 0x2a2020, eye: [0.075, 0.1, 0.13, 0.019], stride: 11, seat: 0.7,
    body: () => sheepBody(new Sculpt(), 0xf3e8d4).paint((_x, y, _z, c) => c.multiplyScalar(lerp(0.75, 1.08, clamp((y - 0.28) / 0.4)))).build(0.028),
    head: () => { const f = fleece(0.02), s = new Sculpt(); s.ell([0, 0.08, 0.08], [0.1, 0.115, 0.13], 0x4f3e38, 0.03).ell([0, 0.03, 0.2], [0.066, 0.062, 0.08], 0x5d4a42, 0.05);
      for (const q of [-1, 1]) s.ell([q * 0.14, 0.1, 0.03], [0.075, 0.026, 0.04], 0x55433b, 0.02, 0, q * -0.35);
      return s.fn((x, y, z) => (Math.hypot(x / 0.12, (y - 0.17) / 0.085, (z - 0.01) / 0.12) - 1) * 0.09 + f(x, y, z), [-0.17, 0.05, -0.15], [0.17, 0.3, 0.17], 0xf3e8d4, 0.02).build(0.018); },
  },
  lamb: {
    wool: true, knees: true, neck: [0, 0.56, 0.2], legs: [0.1, 0.14, 0.34, 0.05], legC: 0xf3e6d4, hoof: 0x7a6256, eye: [0.115, 0.115, 0.145, 0.034], stride: 14, seat: 0.7,
    body: () => { // short, round and fluffy, with a little hanging tail
      const f = fleece(0.02), s = new Sculpt();
      s.fn((x, y, z) => (Math.hypot(x / 0.205, (y - 0.46) / 0.195, z / 0.265) - 1) * 0.19 + f(x, y, z), [-0.27, 0.22, -0.33], [0.27, 0.7, 0.33], 0xfffaf0, 0.05);
      return s.fn((x, y, z) => { const t = clamp((0.54 - y) / 0.2); return Math.hypot(x, z + 0.25 + t * 0.07) - 0.045 - 0.012 * Math.sin(t * 3) + Math.max(0, y - 0.54) + Math.max(0, 0.34 - y) + f(x, y, z) * 0.5; }, [-0.08, 0.27, -0.42], [0.08, 0.62, -0.18], 0xfffaf0, 0.05).build(0.022);
    },
    head: () => { // a big soft head with drooping ears
      const f = fleece(0.014), s = new Sculpt(), face = 0xf9ebda;
      s.cap([0, -0.04, -0.06], [0, 0.07, 0.03], 0.1, 0.12, 0xfffaf0, 0.05).ell([0, 0.125, 0.05], [0.142, 0.138, 0.142], face, 0.04).ell([0, 0.06, 0.165], [0.08, 0.066, 0.075], 0xf8e2d2, 0.06).ell([0, 0.083, 0.236], [0.026, 0.018, 0.014], 0xd98c7c, 0.008);
      for (const q of [-1, 1]) s.cap([q * 0.125, 0.165, 0.0], [q * 0.232, 0.085, 0.012], 0.036, 0.05, 0xf7e4d2, 0.03).ell([q * 0.212, 0.095, 0.044], [0.03, 0.042, 0.022], 0xeeb3a4, 0.012);
      return s.fn((x, y, z) => (Math.hypot(x / 0.135, (y - 0.232) / 0.075, (z - 0.005) / 0.13) - 1) * 0.085 + f(x, y, z), [-0.18, 0.12, -0.16], [0.18, 0.34, 0.16], 0xfffaf0, 0.02)
        .paint((x, y, z, c) => { if (z > 0.12) c.lerp(BLUSH, 0.4 * Math.exp(-(((Math.abs(x) - 0.098) / 0.032) ** 2) - ((y - 0.062) / 0.028) ** 2)); }).build(0.0165); },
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
    neck: [0, 1.34, 0.72], knees: true, legs: [0.19, 0.5, 1.08, 0.075], legC: 0xc89d6a, hoof: 0x7a5a3c, eye: [0.098, 0.74, 0.74, 0.03], stride: 5.6, seat: 1.92,
    body: () => new Sculpt().ell([0, 1.33, 0], [0.33, 0.34, 0.72], 0xcfa572, 0.05).ell([0, 1.68, -0.04], [0.21, 0.28, 0.33], 0xc2935e, 0.2).ell([0, 1.28, 0.5], [0.27, 0.3, 0.3], 0xcfa572, 0.12).ell([-0.19, 1.14, 0.5], [0.13, 0.27, 0.16], 0xcfa572, 0.1).ell([0.19, 1.14, 0.5], [0.13, 0.27, 0.16], 0xcfa572, 0.1).ell([-0.2, 1.16, -0.5], [0.15, 0.32, 0.2], 0xcfa572, 0.1).ell([0.2, 1.16, -0.5], [0.15, 0.32, 0.2], 0xcfa572, 0.1).cap([0, 1.4, -0.7], [0, 0.95, -0.82], 0.03, 0.022, 0xb98a58, 0.03).ell([0, 0.9, -0.825], [0.045, 0.09, 0.045], 0x7a5a3c, 0.02).build(0.044),
    head: () => { const s = new Sculpt(); s.cap([0, -0.08, -0.1], [0, -0.06, 0.24], 0.2, 0.145, 0xcfa572, 0.08).cap([0, -0.06, 0.24], [0, 0.32, 0.46], 0.145, 0.11, 0xcfa572, 0.08).cap([0, 0.32, 0.46], [0, 0.66, 0.5], 0.11, 0.1, 0xcfa572, 0.08).ell([0, 0.72, 0.62], [0.118, 0.115, 0.18], 0xcfa572, 0.07).cap([0, 0.7, 0.74], [0, 0.64, 0.88], 0.084, 0.076, 0xdab685, 0.05);
      for (const q of [-1, 1]) s.ell([q * 0.105, 0.83, 0.48], [0.03, 0.07, 0.035], 0xb98a58, 0.02).ell([q * 0.03, 0.69, 0.945], [0.016, 0.012, 0.01], 0x5b3f2a, 0.005);
      return s.ell([0, 0.84, 0.54], [0.08, 0.055, 0.1], 0x9c7040, 0.03).build(0.03); },
  },
};

/** How much of the leg is above the knee, and how long the bent leg is next to the hip's height. */
const UPPER = 0.53, LEG = 1.035;

export class Animal {
  root = new THREE.Group(); body = new THREE.Group(); head = new THREE.Group(); seat = new THREE.Group();
  heading = 0; speed = 0; graze = 0; air = 0;
  private legs: THREE.Group[] = []; private shins: THREE.Group[] = []; private gait = Math.random(); private tuck = 0; private lope = 0;
  /** Carried in someone's arms, with its legs folded. */
  held = false;
  private phase = Math.random() * 6; private t = Math.random() * 9; private g = 0; private spec: Spec;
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
    if (s.knees) {
      // Thigh and shin are separate, so the leg can fold at the knee.
      const u = h * UPPER, d = h * (LEG - UPPER);
      const thigh = cached('at' + kind, () => new Sculpt().cap([0, 0.06, 0], [0, -u, 0], r * 1.75, r * 0.95, s.legC, 0.04).ell([0, -u, 0], [r * 1.05, r * 1.15, r * 1.1], s.legC, 0.03).build(Math.max(0.014, r * 0.34)));
      const shin = cached('as' + kind, () => new Sculpt().cap([0, 0, 0], [0, -d + r * 0.9, 0], r * 0.95, r * 0.72, s.legC, 0.03).ell([0, -d + r * 0.55, r * 0.2], [r * 1.25, r * 0.62, r * 1.5], s.hoof, 0.02).build(Math.max(0.014, r * 0.34)));
      for (const z of [1, -1]) for (const x of [-1, 1]) { const g = new THREE.Group(), k = new THREE.Group(); g.position.set(x * lx, h, z * lz); k.position.y = -u; add(g, thigh); add(k, shin); g.add(k); this.legs.push(g); this.shins.push(k); this.body.add(g); }
    } else {
      const lg = cached('al' + kind, () => new Sculpt().cap([0, 0.05, 0], [0, -h * 0.5, 0.01], r * 1.35, r, s.legC, 0.04).cap([0, -h * 0.5, 0.01], [0, -h + r, 0], r, r * 0.9, s.legC, 0.03).ell([0, -h + r * 0.6, 0.012], [r * 1.2, r * 0.85, r * 1.35], s.hoof, 0.01).build(Math.max(0.016, r * 0.36)));
      for (const z of [1, -1]) for (const x of [-1, 1]) { const g = new THREE.Group(); g.position.set(x * lx, h, z * lz); add(g, lg); this.legs.push(g); this.root.add(g); }
    }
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
  private nod = 0;
  get pos() { return this.root.position; }
  snap(x: number, y: number, z: number, h = 0) { this.pos.set(x, y, z); this.heading = this.root.rotation.y = h; return this; }
  update(dt: number) {
    this.t += dt;
    const s = this.spec, mv = clamp(this.speed / 2.6), run = clamp((this.speed - 6) / 6), was = Math.sin(this.phase);
    this.phase += dt * s.stride * (0.55 + this.speed * 0.22) * (mv > 0.03 ? 1 : 0);
    if (!s.knees && mv > 0.1 && was * Math.sin(this.phase) < 0) this.onStep?.();
    this.root.rotation.y = dampAngle(this.root.rotation.y, this.heading, 7, dt);
    if (s.knees) this.stride(dt); else {
      this.legs.forEach((l, i) => {
        const walk = [0, Math.PI, Math.PI, 0][i], gal = [0, 0.5, 2.8, 3.3][i];
        l.rotation.x = this.air > 0 ? (i < 2 ? -0.8 : 0.8) : Math.sin(this.phase + lerp(walk, gal, run)) * (0.42 + run * 0.32) * mv;
      });
      this.body.position.y = Math.abs(Math.sin(this.phase)) * (0.03 + run * 0.1) * mv;
      this.body.rotation.x = Math.sin(this.phase + 0.8) * (0.012 + run * 0.06) * mv;
      this.body.rotation.z = Math.sin(this.phase) * 0.022 * mv * (1 - run);
    }
    this.g = damp(this.g, this.graze * (1 - mv), 2.5, dt);
    this.head.rotation.x = this.g * (this.kind === 'sheep' || this.kind === 'lamb' ? 1.05 : 0.7) + Math.sin(this.phase * 2) * 0.06 * mv * (s.knees ? 0 : 1) + this.nod + Math.sin(this.t * 0.8) * 0.04 + (this.g > 0.5 ? Math.sin(this.t * 9) * 0.03 : 0);
    this.head.rotation.y = Math.sin(this.t * 0.37) * 0.2 * (1 - mv);
    this.head.position.y = s.neck[1] - this.g * (s.wool ? 0.16 : 0.05);
  }
  /**
   * Walks or gallops on jointed legs. Each hoof follows its own path: flat along the ground while it
   * carries weight, then up and forward through the air. The knees bend to reach it.
   */
  private stride(dt: number) {
    const s = this.spec, [, lz, h] = s.legs, camel = this.kind === 'camel', mv = clamp(this.speed / (camel ? 1.6 : 0.8));
    this.lope = damp(this.lope, camel ? clamp((this.speed - 4) / 3.5) : 0, 3, dt); this.tuck = damp(this.tuck, +(this.air > 0.12), 11, dt);
    const run = this.lope, was = this.gait, reach = lerp(Math.min(0.42, 0.16 + this.speed * 0.1), 0.62, run) * h, duty = lerp(0.62, 0.34, run);
    // Strides per second: a walking hoof matches the ground, a gallop keeps a steady beat.
    const rate = mv > 0.02 ? lerp((this.speed * duty) / (2 * reach), 1.75 + this.speed * 0.045, run) : 0;
    this.gait = (this.gait + rate * dt * (1 - this.tuck * 0.85)) % 1; const p = this.gait, W = Math.PI * 2;
    if (mv > 0.3 && this.tuck < 0.4 && (was > p || (was < 0.5 && p >= 0.5))) this.onStep?.();
    // The back dips as the front legs land and lifts as the hind legs drive.
    const pitch = Math.cos(W * (p - 0.7)) * 0.1 * run * mv * (1 - this.tuck) - this.tuck * 0.1, lift = (Math.cos(W * 2 * (p - 0.43)) * 0.02 + Math.cos(W * (p - 0.96)) * 0.065 - 0.03) * run * mv + Math.cos(W * 2 * p) * 0.012 * mv * (1 - run), mid = h * 1.2, bank = Math.sin(W * p) * 0.03 * mv * (1 - run);
    this.body.rotation.set(pitch, 0, bank); this.body.position.set(0, lift + mid * (1 - Math.cos(pitch)), -mid * Math.sin(pitch));
    this.nod = Math.cos(W * (p - 0.8)) * 0.15 * run * mv - pitch * 0.5 + Math.cos(W * 2 * p) * 0.03 * mv * (1 - run) + run * 0.12;
    this.seat.rotation.x = -pitch * 0.75 + run * 0.1; this.seat.position.y = s.seat + Math.max(0, Math.cos(W * (p - 0.08))) * 0.05 * run * mv;
    const c = Math.cos(pitch), n = Math.sin(pitch), up = h * UPPER, lo = h * (LEG - UPPER);
    this.legs.forEach((leg, i) => {
      const front = i < 2, hz = (front ? 1 : -1) * lz;
      if (this.held) { leg.rotation.x = front ? -1.15 : 0.75; this.shins[i].rotation.x = front ? 2.1 : -1.9; return; }
      // Camels pace: both legs on a side swing together. In a gallop the hind pair lands first, then the front pair.
      const q = (p - lerp([0.6, 0.1, 0.5, 0][i], [0.62, 0.48, 0.13, 0][i], run) + 2) % 1;
      let fz, fy; if (q < duty) { fz = lerp(reach, -reach, q / duty); fy = 0; } else { const k = (q - duty) / (1 - duty), e = k * k * (3 - 2 * k); fz = lerp(-reach, reach, e); fy = Math.sin(Math.PI * k ** 0.8) * lerp(0.13, front ? 0.42 : 0.36, run) * h; }
      fz *= mv; fy *= mv; fz = lerp(fz, front ? 0.34 * h : -0.5 * h, this.tuck); fy = lerp(fy, (front ? 0.5 : 0.34) * h, this.tuck);
      // Hoof position in the swaying body's own space, measured from the hip.
      const wy = fy - this.body.position.y, wz = hz + fz - this.body.position.z, y = wy * c + wz * n - h, z = -wy * n + wz * c - hz;
      const d = clamp(Math.hypot(y, z), Math.abs(up - lo) + 0.02, up + lo - 0.002), bend = Math.PI - Math.acos(clamp((up * up + lo * lo - d * d) / (2 * up * lo), -1, 1)), at = Math.acos(clamp((up * up + d * d - lo * lo) / (2 * up * d), -1, 1));
      // Front knees point forward and hocks point back.
      const dir = Math.atan2(-z, -y), w = front ? 1 : -1; leg.rotation.x = dir - at * w; this.shins[i].rotation.x = bend * w;
    });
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
