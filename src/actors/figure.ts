import * as THREE from 'three';
import { Sculpt, cached } from '../core/sculpt';
import { Kit } from '../world/kit';
import { MAT, glow, paint } from '../world/materials';
import { clamp, damp, dampAngle, lerp, smooth } from '../core/math';

type Cover = 'veil' | 'keffiyeh' | 'turban' | 'crown' | 'cap' | 'hair';
export type Pose = 'idle' | 'pray' | 'hold' | 'carry' | 'staff' | 'raise' | 'open' | 'cradle' | 'lamb';
export interface Look {
  robe: number; tunic: number; trim: number; mantle?: number; sash: number;
  cover: Cover; coverColor?: number; band?: number;
  skin: number; hair: number; beard?: 'full' | 'long' | 'short'; soft?: boolean;
  height?: number; staff?: boolean; wings?: boolean;
}

export const LOOKS = {
  mary: { robe: 0x3f6fb5, tunic: 0xf1e4d0, trim: 0xe7c77a, mantle: 0x2f5aa3, sash: 0xe9dcc2, cover: 'veil', coverColor: 0x4f86cf, skin: 0xd9a07a, hair: 0x3a2318, soft: true, height: 0.96 },
  joseph: { robe: 0x8a5a36, tunic: 0xd9c39a, trim: 0x5f7a4c, mantle: 0x5d6f45, sash: 0xb5523b, cover: 'keffiyeh', coverColor: 0xe6d3ad, band: 0x6b3f27, skin: 0xc58a62, hair: 0x38241a, beard: 'full', staff: true, height: 1.05 },
  innkeeper: { robe: 0xa8482f, tunic: 0xead8b6, trim: 0xe0a54a, sash: 0x3f5a52, cover: 'cap', coverColor: 0x3f5a52, skin: 0xcc9068, hair: 0x75675c, beard: 'short', height: 1.0 },
  shepherd: { robe: 0xb99a6c, tunic: 0xe8d9b8, trim: 0x7c8a55, mantle: 0x8a9a62, sash: 0x8c4a34, cover: 'keffiyeh', coverColor: 0xc9d0a0, band: 0x8c4a34, skin: 0xb97f58, hair: 0x2d1c14, soft: true, height: 0.86, staff: true },
  shepherd2: { robe: 0x6d6a58, tunic: 0xcdbb92, trim: 0xa97b42, mantle: 0xd8c8a4, sash: 0x5c3d2b, cover: 'keffiyeh', coverColor: 0xb8674a, band: 0x2e211a, skin: 0xa8704c, hair: 0x9a9088, beard: 'long', height: 1.04, staff: true },
  shepherd3: { robe: 0x7c4b3a, tunic: 0xddc9a2, trim: 0xc99a55, sash: 0xcdb27a, cover: 'cap', coverColor: 0xd6c096, skin: 0xb97f58, hair: 0x2d1c14, beard: 'short', height: 1.0 },
  melchior: { robe: 0x7a2747, tunic: 0xe9c983, trim: 0xe8b64c, mantle: 0xa83a4c, sash: 0xe8b64c, cover: 'crown', coverColor: 0xe8b64c, skin: 0xcd9670, hair: 0xe6e0d6, beard: 'long', height: 1.05 },
  caspar: { robe: 0x1f6a62, tunic: 0xf0dcae, trim: 0xe8b64c, mantle: 0x2f8d7d, sash: 0xd9713a, cover: 'turban', coverColor: 0xf1e6cc, band: 0xc9443a, skin: 0xb67a50, hair: 0x4a2d1c, beard: 'short', height: 1.03 },
  balthazar: { robe: 0x4b3a86, tunic: 0xe6d6b4, trim: 0xe8b64c, mantle: 0x6a50b0, sash: 0xe8b64c, cover: 'turban', coverColor: 0x7e62c8, band: 0xe8b64c, skin: 0x6e4430, hair: 0x1d1310, beard: 'full', height: 1.07 },
  traveller: { robe: 0x7a7466, tunic: 0xd4c5a0, trim: 0x9c6b42, sash: 0x4f5d68, cover: 'cap', coverColor: 0xa98a5c, skin: 0xc08a64, hair: 0xb9b0a6, beard: 'long', height: 0.98 },
  woman: { robe: 0xb06a4e, tunic: 0xe9d9b6, trim: 0xd9a75a, sash: 0x6f7c52, cover: 'veil', coverColor: 0xe2c39a, skin: 0xc58a62, hair: 0x3a2318, soft: true, height: 0.95 },
  elder: { robe: 0x56657a, tunic: 0xd9ccb0, trim: 0xb08a50, sash: 0x8a5a3c, cover: 'keffiyeh', coverColor: 0xe9e0cc, band: 0x4a4238, skin: 0xbd8761, hair: 0xd9d2c8, beard: 'long', height: 1.0 },
  angel: { robe: 0xfff1d0, tunic: 0xffffff, trim: 0xf3c667, sash: 0xf3c667, cover: 'hair', skin: 0xe2ae88, hair: 0xb98545, soft: true, height: 1.12, wings: true },
  child: { robe: 0xe9dcc0, tunic: 0xf6ecd8, trim: 0x6f93c4, sash: 0x6f93c4, cover: 'hair', skin: 0xd9a07a, hair: 0x3a2318, height: 0.5 },
} satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;

const H = 1.08;
const coneR = (y: number) => lerp(0.37, 0.16, clamp(y / H) ** 0.75);

function body(l: Look) {
  const s = new Sculpt(), tunic = new THREE.Color(l.tunic), trim = new THREE.Color(l.trim), robe = new THREE.Color(l.robe);
  const cone = (extra: number, folds: number) => (x: number, y: number, z: number) => {
    const a = Math.atan2(x, z), t = clamp(y / H);
    const r = coneR(y) + extra + (Math.sin(a * 11 + y * 2) * 0.6 + Math.sin(a * 7 - y * 3 + 1) * 0.4) * folds * (1 - t) ** 1.2;
    return Math.max((Math.hypot(x, z * 1.12) - r) * 0.86, -y + 0.015, y - H);
  };
  s.fn(cone(0, 0.03), [-0.42, 0, -0.42], [0.42, H, 0.42], l.robe, 0.02);
  s.ell([0, 0.98, 0], [0.235, 0.13, 0.16], l.robe, 0.09);
  s.cap([0, 1.02, 0], [0, 1.18, 0], 0.075, 0.07, l.skin, 0.03);
  s.ring([0, 0.66, 0], 0.232, 0.032, l.sash, 0.015, 1.12);
  s.cap([0.07, 0.64, 0.21], [0.1, 0.38, 0.27], 0.03, 0.038, l.sash, 0.015);
  if (l.mantle !== undefined) {
    const out = cone(0.036, 0.045), m = new THREE.Color(l.mantle);
    s.fn((x, y, z) => {
      const open = 0.12 + (1 - y / H) * 0.16; // open down the front
      const shoulder = (Math.hypot(x / 0.285, (y - 0.97) / 0.17, z / 0.21) - 1) * 0.17;
      const shell = Math.min(Math.max(out(x, y, z), 0.08 - y), shoulder);
      return Math.max(shell, z > 0 ? (open - Math.abs(x)) * 0.8 : -1);
    }, [-0.46, 0, -0.46], [0.46, 1.16, 0.46], m, 0.012);
  }
  s.paint((x, y, z, c) => {
    const isRobe = Math.abs(c.r - robe.r) + Math.abs(c.g - robe.g) + Math.abs(c.b - robe.b) < 0.02;
    const edge = 0.05 + (1 - y / H) * 0.09 - Math.abs(x);
    if (isRobe && z > 0 && y < 1.05) { c.lerp(trim, smooth(-0.048, -0.02, edge)); c.lerp(tunic, smooth(-0.014, 0.014, edge)); }
    else if (isRobe && y > 1.03) c.copy(trim);
    c.lerp(trim, smooth(0.045, 0.055, y) * smooth(0.105, 0.095, y));
    c.multiplyScalar(lerp(0.72, 1.05, clamp(y / 0.9)));
  });
  return s.build(0.021);
}

function head(l: Look) {
  const s = new Sculpt(), skin = new THREE.Color(l.skin), hair = l.hair, cov = l.coverColor ?? l.hair;
  s.ell([0, 0.21, 0], [0.205, 0.225, 0.2], l.skin, 0.03);
  s.ell([0, 0.115, 0.05], [0.13, 0.1, 0.13], l.skin, 0.08);
  s.ell([0, 0.17, 0.2], [0.017, 0.025, 0.02], l.skin, 0.02);
  for (const q of [-1, 1]) s.ell([q * 0.2, 0.19, 0], [0.03, 0.05, 0.035], l.skin, 0.02);
  // Hair wraps the skull and is cut away around the face.
  const shell = (R: number, cutY: number, drop: number, color: number, face: [number, number, number]) => s.fn((x, y, z) => {
    const o = (Math.hypot(x / (0.205 + R), (y - 0.225) / (0.225 + R), (z + 0.012) / (0.2 + R)) - 1) * 0.21;
    const f = (Math.hypot(x / face[0], (y - face[1]) / face[2], (z - 0.24) / 0.2) - 1) * 0.15;
    let d = Math.max(o, -f);
    if (drop) { // cloth falling over the neck and shoulders
      const t = clamp((0.24 - y) / drop), r = lerp(0.2 + R, 0.255 + R, t) + Math.sin(Math.atan2(x, z) * 9) * 0.012 * t;
      const skirt = Math.max((Math.hypot(x, z * 1.15 + 0.01) - r) * 0.9, y - 0.24, 0.24 - drop - y);
      const gap = Math.max(z > -0.02 ? (0.115 + t * 0.05 - Math.abs(x)) : -1, -1);
      d = Math.min(d, Math.max(skirt, gap, 0.0 - (Math.hypot(x, z * 1.15) - r + 0.04)));
    } else d = Math.max(d, cutY - y);
    return d;
  }, [-0.34, 0.24 - (drop || 0.2), -0.34], [0.34, 0.52, 0.34], color, 0.012);
  if (l.cover !== 'keffiyeh') shell(0.022, 0.1, l.soft && l.cover !== 'veil' ? 0.26 : 0, hair, [0.165, 0.17, 0.175]);
  if (l.cover === 'veil') shell(0.055, 0, 0.42, cov, [0.182, 0.18, 0.2]);
  if (l.cover === 'keffiyeh') {
    shell(0.05, 0, 0.36, cov, [0.18, 0.165, 0.185]);
    s.ring([0, 0.345, -0.012], 0.206, 0.024, l.band ?? 0x3a2318, 0.008);
  }
  if (l.cover === 'cap') { s.ell([0, 0.34, -0.012], [0.225, 0.14, 0.222], cov, 0.015); s.ring([0, 0.32, -0.012], 0.212, 0.03, cov, 0.02); }
  if (l.cover === 'turban') {
    s.ell([0, 0.42, -0.01], [0.2, 0.13, 0.2], cov, 0.02);
    for (let i = 0; i < 3; i++) s.fn(tilted(i), [-0.3, 0.25, -0.3], [0.3, 0.5, 0.3], cov, 0.012);
    s.ell([0, 0.41, 0.225], [0.035, 0.045, 0.025], l.band ?? 0xc9443a, 0.008);
  }
  if (l.beard) {
    const L = { short: 0.05, full: 0.13, long: 0.24 }[l.beard];
    s.cap([-0.155, 0.13, 0.08], [0, 0.03, 0.15], 0.05, 0.075, hair, 0.05).cap([0.155, 0.13, 0.08], [0, 0.03, 0.15], 0.05, 0.075, hair, 0.05);
    s.cap([0, 0.045, 0.145], [0, 0.03 - L, 0.155], 0.085, 0.03, hair, 0.05);
    s.cap([-0.062, 0.112, 0.19], [0, 0.128, 0.205], 0.02, 0.026, hair, 0.02).cap([0.062, 0.112, 0.19], [0, 0.128, 0.205], 0.02, 0.026, hair, 0.02);
  }
  const blush = new THREE.Color(0xd0604a), trimC = new THREE.Color(l.trim);
  s.paint((x, y, z, c) => {
    if (z > 0.1 && Math.abs(c.r - skin.r) + Math.abs(c.g - skin.g) < 0.04) c.lerp(blush, 0.3 * Math.exp(-(((Math.abs(x) - 0.12) / 0.045) ** 2) - ((y - 0.15) / 0.035) ** 2));
    if (l.trim && l.cover === 'veil' && z > 0 && y > 0.1) { const f = Math.hypot(x / 0.182, (y - 0.18) / 0.2, (z - 0.24) / 0.2); if (Math.hypot(x, y - 0.21, z) > 0.235) c.lerp(trimC, smooth(1.2, 1.1, f)); }
  });
  return s.build(0.0165);
}
const tilted = (i: number) => {
  const a = (i - 1) * 0.34, ca = Math.cos(a), sa = Math.sin(a), y0 = 0.37 + (i % 2) * 0.03;
  return (x: number, y: number, z: number) => { const X = ca * x + sa * (y - y0), Y = -sa * x + ca * (y - y0); return Math.hypot(Math.hypot(X, z + 0.01) - 0.205, Y) - 0.056; };
};
const arm = (l: Look, side: number) => {
  const c = l.mantle ?? l.robe;
  return new Sculpt().cap([0, 0, 0], [side * 0.075, -0.2, 0.01], 0.07, 0.075, c, 0.04).cap([side * 0.075, -0.2, 0.01], [side * 0.06, -0.37, 0.05], 0.075, 0.092, c, 0.05)
    .ring([side * 0.06, -0.395, 0.055], 0.066, 0.024, l.trim, 0.01).ell([side * 0.058, -0.445, 0.065], [0.045, 0.055, 0.045], l.skin, 0.01).build(0.02);
};

function wingGeo(side: number) {
  const k = new Kit(), f = new THREE.SphereGeometry(0.5, 10, 8);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) {
    const t = i / (8 - row), L = [0.95, 0.66, 0.4][row] * (1 - t * 0.35), a = lerp(-0.25, 1.55, t);
    const bx = 0.1 + t * 0.5 - row * 0.02, by = 0.35 + Math.sin(t * 1.9) * 0.34;
    k.add(f, new THREE.Color(0xffffff).lerp(new THREE.Color(0xffd98f), (1 - t) * 0.45 + row * 0.08), [side * (bx + Math.sin(a) * L * 0.4), by - Math.cos(a) * L * 0.42, -0.02 + row * 0.03 - t * 0.06], [0, 0, side * a], [0.17 - row * 0.02, L, 0.045]);
  }
  return k.geo();
}
const wingMat = paint({ rough: 0.6, rim: 1.0, grain: 0.04 });
wingMat.emissive = new THREE.Color(0xffd9a0); wingMat.emissiveIntensity = 0.24;
const angelMat = paint({ rough: 0.6, rim: 1.0, grain: 0.04 });
angelMat.emissive = new THREE.Color(0xffcf90); angelMat.emissiveIntensity = 0.12;

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o;
};
const EYE = new THREE.SphereGeometry(1, 14, 10), GLINT = new THREE.MeshBasicMaterial({ color: 0xffffff });

/** Shapes the arms: shoulder rotation x (forward) and z (inward) for left and right. */
const POSES: Record<Pose, [number, number, number, number]> = {
  idle: [0.05, 0, 0.05, 0], pray: [-1.2, 0.62, -1.2, 0.62], hold: [-1.15, 0.35, -1.15, 0.35], carry: [-1.35, 0.1, -1.35, 0.1],
  staff: [0.05, 0, -0.95, -0.12], raise: [-2.5, -0.35, -2.5, -0.35], open: [-0.75, -0.65, -0.75, -0.65], cradle: [-1.0, 0.7, -1.15, 0.6], lamb: [-1.3, 0.72, -0.95, -0.12],
};

export class Figure {
  root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  hand = new THREE.Group();
  pose: Pose = 'idle';
  heading = 0; speed = 0; kneel = 0; talking = false; asleep = false;
  lookAt: THREE.Vector3 | null = null;
  private arms: THREE.Group[] = []; private wings: THREE.Group[] = []; private eyes = new THREE.Group();
  private a = [0, 0, 0, 0]; private phase = Math.random() * 6; private blink = 1 + Math.random() * 3; private t = Math.random() * 10;
  private feet: THREE.Mesh[] = []; private kn = 0; private hx = 0; private hy = 0;
  onStep?: () => void;
  staff?: THREE.Object3D;
  look: Look;

  constructor(public name: LookName) {
    const l = (this.look = LOOKS[name] as Look), mat = l.wings ? angelMat : MAT.figure;
    this.root.add(this.body);
    this.body.add(mesh(cached('b-' + name, () => body(l)), mat));
    const h = mesh(cached('h-' + name, () => head(l)), mat);
    this.head.position.y = 1.1;
    this.head.add(h, this.eyes);
    for (const s of [-1, 1]) {
      const e = mesh(EYE, MAT.eye, false); e.scale.set(0.022, 0.032, 0.014); e.position.set(s * 0.078, 0.212, 0.189); e.rotation.y = s * 0.35;
      const g = mesh(EYE, GLINT, false); g.scale.setScalar(0.0062); g.position.set(s * 0.078 + 0.009, 0.224, 0.2025);
      this.eyes.add(e, g);
      const b = mesh(new THREE.CapsuleGeometry(l.soft ? 0.006 : 0.0095, 0.045, 4, 8), new THREE.MeshStandardMaterial({ color: l.hair, roughness: 0.9 }), false);
      b.position.set(s * 0.08, 0.272, 0.188); b.rotation.set(0, s * 0.4, Math.PI / 2 + s * -0.16); this.head.add(b);
    }
    if (!l.beard) {
      const m = mesh(new THREE.TorusGeometry(0.03, 0.0055, 6, 12, 1.7), new THREE.MeshStandardMaterial({ color: 0x8c4334, roughness: 0.7 }), false);
      m.position.set(0, 0.142, 0.2135); m.rotation.set(0.25, 0, Math.PI + 0.72); this.head.add(m);
    }
    if (l.cover === 'crown') {
      const k = new Kit().add(new THREE.CylinderGeometry(0.2, 0.19, 0.09, 24, 1, true), 0xf0c05a);
      k.add(new THREE.TorusGeometry(0.192, 0.014, 8, 28), 0xf0c05a, [0, -0.045, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.add(new THREE.ConeGeometry(0.045, 0.12, 6), 0xf0c05a, [Math.sin(a) * 0.196, 0.09, Math.cos(a) * 0.196]).add(new THREE.SphereGeometry(0.02, 8, 6), i % 2 ? 0xffffff : 0xffd98a, [Math.sin(a) * 0.2, 0.155, Math.cos(a) * 0.2]); }
      const c = mesh(cached('crown', () => k.geo()), MAT.gold); (c.material as THREE.Material).side = THREE.DoubleSide; c.position.y = 0.4; this.head.add(c);
    }
    this.body.add(this.head);
    [-1, 1].forEach((s, i) => {
      const g = new THREE.Group(); g.position.set(s * 0.2, 1.0, 0); g.add(mesh(cached(`a-${name}-${s}`, () => arm(l, s)), mat));
      this.arms.push(g); this.body.add(g);
      const f = mesh(EYE, new THREE.MeshStandardMaterial({ color: 0x5b3b28, roughness: 0.9 })); f.scale.set(0.065, 0.04, 0.12); f.position.set(s * 0.11, 0.035, 0.1); this.feet.push(f); this.root.add(f);
      if (i === 1) { this.hand.position.set(0.058, -0.45, 0.07); g.add(this.hand); }
    });
    if (l.staff) {
      const k = new Kit().cyl(0.018, 0.024, 1.6, 0x6d4a31, [0, 0.2, 0], [0, 0, 0], 8);
      if (name.startsWith('shep')) k.add(new THREE.TorusGeometry(0.1, 0.018, 8, 18, 3.6), 0x6d4a31, [0, 1.02, 0.1], [0, Math.PI / 2, -0.25]);
      this.staff = mesh(cached('staff-' + name, () => k.geo()), MAT.prop); this.hand.add(this.staff); this.pose = 'staff';
    }
    if (l.wings) for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * 0.06, 0.62, -0.17); g.add(mesh(cached('w' + s, () => wingGeo(s)), wingMat, false));
      this.wings.push(g); this.body.add(g);
    }
    this.root.scale.setScalar(l.height ?? 1);
  }
  get pos() { return this.root.position; }

  face(p: THREE.Vector3) { this.heading = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  snap(x: number, y: number, z: number, heading = 0) { this.pos.set(x, y, z); this.heading = this.root.rotation.y = heading; return this; }

  update(dt: number) {
    this.t += dt;
    const mv = clamp(this.speed / 3.6), was = Math.sin(this.phase);
    this.phase += dt * (5 + this.speed * 1.5) * (mv > 0.03 ? 1 : 0);
    const s = Math.sin(this.phase), t = this.t;
    if (mv > 0.1 && was * s < 0) this.onStep?.();
    this.kn = damp(this.kn, this.kneel, 4, dt);
    this.root.rotation.y = dampAngle(this.root.rotation.y, this.heading, 10, dt);
    this.body.position.y = Math.abs(s) * 0.05 * mv - this.kn * 0.3 + Math.sin(t * 1.6) * 0.004;
    this.body.rotation.set(mv * 0.07 + this.kn * 0.12, 0, s * 0.05 * mv);
    this.body.scale.y = 1 + Math.sin(t * 1.6) * 0.006;
    this.feet.forEach((f, i) => {
      const p = this.phase + i * Math.PI;
      f.position.z = 0.1 + Math.cos(p) * 0.15 * mv - this.kn * 0.2; f.position.y = 0.035 + Math.max(0, Math.sin(p)) * 0.08 * mv; f.visible = this.kn < 0.4;
    });
    const P = POSES[this.pose], swing = Math.cos(this.phase) * 0.5 * mv;
    P.forEach((v, i) => { this.a[i] = damp(this.a[i], v, 7, dt); });
    const talk = this.talking ? Math.sin(t * 5) * 0.12 : 0;
    const freeL = this.pose === 'idle' || this.pose === 'staff' ? 1 : 0.1, freeR = this.pose === 'idle' ? 1 : 0.1;
    this.arms[0].rotation.set(this.a[0] + swing * freeL - Math.abs(talk) * 2 * freeL, 0, this.a[1] - 0.06);
    this.arms[1].rotation.set(this.a[2] - swing * freeR - talk * 0.6, 0, -this.a[3] + 0.06);
    if (this.staff) this.staff.rotation.x = -this.arms[1].rotation.x - this.body.rotation.x;
    // Head: glance at whoever matters, nod a little while speaking.
    let hy = Math.sin(t * 0.5) * 0.08, hx = this.kn * 0.22 + (this.pose === 'pray' ? 0.2 : 0);
    if (this.lookAt) {
      const dx = this.lookAt.x - this.pos.x, dz = this.lookAt.z - this.pos.z, a = Math.atan2(dx, dz) - this.root.rotation.y;
      hy = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.85, 0.85);
      hx = clamp(-Math.atan2(this.lookAt.y - (this.pos.y + 1.3), Math.hypot(dx, dz)), -0.65, 0.5);
    }
    this.hy = damp(this.hy, hy, 5, dt); this.hx = damp(this.hx, hx, 5, dt);
    this.head.rotation.set(this.hx + (this.talking ? Math.sin(t * 7) * 0.035 : 0), this.hy, this.talking ? Math.sin(t * 3.1) * 0.04 : 0);
    this.blink -= dt;
    const shut = this.asleep || this.blink < 0.1; this.eyes.scale.y = shut ? 0.12 : 1; this.eyes.position.y = shut ? 0.187 : 0;
    if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.4;
    this.wings.forEach((w, i) => { const q = i ? 1 : -1; w.rotation.y = q * (0.28 + Math.sin(t * 1.9) * 0.16); w.rotation.z = q * Math.sin(t * 1.9) * 0.05; });
  }
}

/** The baby, wrapped in swaddling clothes. */
export function baby() {
  const s = new Sculpt(), wrap = 0xf6ecd8;
  s.cap([0, 0.08, 0.02], [0, 0.07, 0.34], 0.105, 0.07, wrap, 0.05).ell([0, 0.1, -0.12], [0.092, 0.092, 0.095], 0xe0a884, 0.02);
  s.fn((x, y, z) => { const o = Math.hypot(x, y - 0.1, z + 0.13) - 0.115, f = Math.hypot(x / 0.075, (y - 0.19) / 0.1, (z + 0.11) / 0.08) - 1; return Math.max(o, -f * 0.07); }, [-0.14, -0.04, -0.26], [0.14, 0.24, 0.02], wrap, 0.02);
  for (let i = 0; i < 3; i++) s.ring([0, 0.075, 0.08 + i * 0.09], 0.001, 0.001, wrap, 0.001);
  s.paint((x, y, z, c) => { if (z > -0.02 && Math.sin((z + x * 0.8) * 52) > 0.62) c.multiplyScalar(0.8); if (Math.hypot(Math.abs(x) - 0.035, z + 0.105) < 0.014 && y > 0.14) c.set(0xd97f6a); });
  const g = new THREE.Group(); g.add(mesh(cached('baby', () => s.build(0.0125)), MAT.figure));
  for (const q of [-1, 1]) { const e = mesh(new THREE.TorusGeometry(0.014, 0.003, 5, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0x4a2a1c }), false); e.position.set(q * 0.032, 0.185, -0.135); e.rotation.set(-Math.PI / 2, 0, 0); g.add(e); }
  return g;
}

const TREASURE = { gold: 0xf0b840, frankincense: 0xe8d5a8, myrrh: 0x9a4a3a } as const;
export type Gift = keyof typeof TREASURE;
export function gift(kind: Gift) {
  const g = new THREE.Group(), c = TREASURE[kind];
  if (kind === 'gold') {
    g.add(new Kit().box([0.34, 0.2, 0.24], 0x7d2f2a, [0, 0.1, 0], [0, 0, 0], 0.03).add(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 18, 1, false, 0, Math.PI), 0x93382f, [0, 0.21, 0], [0, 0, Math.PI / 2]).mesh(MAT.figure));
    const k = new Kit(); for (const x of [-0.13, 0, 0.13]) k.box([0.03, 0.22, 0.26], c, [x, 0.1, 0], [0, 0, 0], 0.01); k.add(new THREE.SphereGeometry(0.03, 10, 8), c, [0, 0.19, 0.13]);
    g.add(k.mesh(MAT.gold));
  } else if (kind === 'frankincense') {
    g.add(new Kit().lathe([[0, 0], [0.1, 0], [0.05, 0.05], [0.05, 0.08], [0.14, 0.14], [0.15, 0.2], [0.11, 0.24], [0.09, 0.3], [0.03, 0.36], [0.035, 0.39], [0, 0.42]], 0xf0c468).mesh(MAT.gold));
  } else {
    g.add(new Kit().lathe([[0, 0], [0.08, 0], [0.14, 0.1], [0.12, 0.22], [0.055, 0.28], [0.07, 0.33], [0, 0.33]], 0x3f7f7a).add(new THREE.SphereGeometry(0.05, 12, 8), 0xf0c468, [0, 0.36, 0]).mesh(MAT.figure));
    g.add(new Kit().add(new THREE.TorusGeometry(0.135, 0.012, 6, 24), 0xf0c468, [0, 0.13, 0], [Math.PI / 2, 0, 0]).mesh(MAT.gold));
  }
  return g;
}
export { glow };

/** A light, low-detail angel for filling the sky. */
export function hostGeo() {
  return cached('host', () => {
    const l = LOOKS.angel as Look, k = new Kit(), s = new Sculpt();
    s.fn((x, y, z) => Math.max((Math.hypot(x, z) - coneR(y) * 0.95) * 0.86, -y, y - H), [-0.4, 0, -0.4], [0.4, H, 0.4], l.robe, 0.02)
      .ell([0, 1.31, 0], [0.2, 0.22, 0.2], l.hair, 0.02).ell([0, 1.3, 0.07], [0.15, 0.17, 0.16], l.skin, 0.01)
      .cap([-0.2, 1, 0], [-0.4, 1.35, 0.2], 0.07, 0.08, l.robe, 0.04).cap([0.2, 1, 0], [0.4, 1.35, 0.2], 0.07, 0.08, l.robe, 0.04);
    k.add(s.build(0.075), 0xffffff);
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const a = lerp(-0.2, 1.4, i / 4); k.add(new THREE.SphereGeometry(0.5, 6, 5), 0xfff3da, [q * (0.25 + Math.sin(a) * 0.45), 1 - Math.cos(a) * 0.4, -0.18], [0, q * 0.25, q * a], [0.2, 1.0, 0.05]); }
    return k.geo();
  });
}
const hostMat = paint({ rough: 0.6, rim: 0.6, grain: 0.04 });
hostMat.emissive = new THREE.Color(0xffd9a0); hostMat.emissiveIntensity = 0.16;
export { hostMat };
