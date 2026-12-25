import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fbm, noise, rng, clamp } from '../core/math';
import { MAT, glow, paint } from './materials';
import { Sculpt, cached } from '../core/sculpt';

type V3 = [number, number, number];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

/** Collects many coloured parts and bakes them into a single mesh. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1, shade = 0) {
    let q = g.index ? g.toNonIndexed() : g.clone();
    if (g.userData.shared) q = q.clone();
    const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    q.applyMatrix4(M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), scale));
    const nn = q.attributes.normal;
    for (let i = 0; i < nn.count; i++) if (!(Math.hypot(nn.getX(i), nn.getY(i), nn.getZ(i)) > 0.01)) nn.setXYZ(i, 0, 1, 0);
    const n = q.attributes.position.count, base = new THREE.Color(color), old = g.attributes.color ? q.attributes.color : null;
    const col = new Float32Array(n * 3);
    q.computeBoundingBox();
    const y0 = q.boundingBox!.min.y, h = q.boundingBox!.max.y - y0 || 1;
    for (let i = 0; i < n; i++) {
      const k = 1 - shade * (1 - clamp((q.attributes.position.getY(i) - y0) / h * 1.6));
      col[i * 3] = base.r * k * (old ? old.getX(i) : 1);
      col[i * 3 + 1] = base.g * k * (old ? old.getY(i) : 1);
      col[i * 3 + 2] = base.b * k * (old ? old.getZ(i) : 1);
    }
    for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a);
    q.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(q);
    return this;
  }
  box(size: V3, color: THREE.ColorRepresentation, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], round = 0.05, shade = 0) {
    return this.add(new RoundedBoxGeometry(...size, 2, Math.min(round, ...size.map((q) => q * 0.45))), color, p, r, 1, shade);
  }
  cyl(r0: number, r1: number, h: number, color: THREE.ColorRepresentation, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], seg = 14) {
    return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, p, r);
  }
  lathe(pts: [number, number][], color: THREE.ColorRepresentation, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 24), color, p, r, s);
  }
  geo() { return mergeGeometries(this.parts)!; }
  mesh(mat: THREE.Material = MAT.prop, cast = true) {
    const m = new THREE.Mesh(this.geo(), mat);
    m.castShadow = cast; m.receiveShadow = true;
    return m;
  }
}

/** Ground mesh built from a height function and a colour function. */
export function terrain(w: number, d: number, cx: number, cz: number, step: number, h: (x: number, z: number) => number, col: (x: number, z: number, slope: number, c: THREE.Color) => void, mat: THREE.Material = MAT.ground) {
  const nx = Math.ceil(w / step), nz = Math.ceil(d / step);
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = h(x, z), e = 0.3;
    const gx = (h(x + e, z) - h(x - e, z)) / (2 * e), gz = (h(x, z + e) - h(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
    p.setXYZ(i, x, y, z); n.setXYZ(i, -gx / l, 1 / l, -gz / l);
    col(x, z, 1 - 1 / l, k);
    c.set([k.r, k.g, k.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export interface Spot { x: number; y: number; z: number; s: number; r: number; tint?: number }
/** Many copies of one geometry in a single draw call. */
export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], cast = true, tilt = 0) {
  const m = new THREE.InstancedMesh(geo, mat, spots.length), r = rng(spots.length + 3), k = new THREE.Color();
  spots.forEach((s, i) => {
    M.compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromEuler(E.set((r() - 0.5) * tilt, s.r, (r() - 0.5) * tilt)), new THREE.Vector3(s.s, s.s, s.s));
    m.setMatrixAt(i, M);
    m.setColorAt(i, k.setScalar(s.tint ?? 0.85 + r() * 0.3));
  });
  m.castShadow = cast; m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
}

/* ---------- plants and stones ---------- */

export const rockGeo = (seed = 1) => cached('rock' + seed, () => {
  const r = rng(seed * 97), s = new Sculpt();
  s.ell([0, 0.2, 0], [0.55 + r() * 0.2, 0.38 + r() * 0.15, 0.5], 0x9a8a7c, 0.1);
  s.ell([(r() - 0.5) * 0.7, 0.1, (r() - 0.5) * 0.6], [0.35, 0.25 + r() * 0.2, 0.36], 0x8d7d72, 0.12);
  s.ell([(r() - 0.5) * 0.8, 0.12, (r() - 0.5) * 0.6], [0.3, 0.22, 0.28], 0xa59383, 0.12);
  return s.build(0.07);
});

const foliage = (key: string, blobs: [V3, V3 | number][], a: number, b: number, bump = 0.05) => cached(key, () => {
  const s = new Sculpt(), ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (const [p, r] of blobs) {
    const R = typeof r === 'number' ? [r, r, r] : r;
    s.fn((x, y, z) => {
      const q = Math.hypot((x - p[0]) / R[0], (y - p[1]) / R[1], (z - p[2]) / R[2]);
      return (q - 1) * Math.min(...R) * 0.8 + Math.sin(x * 17 + y * 9) * Math.sin(y * 15 + z * 7) * Math.sin(z * 18 + x * 5) * bump;
    }, [p[0] - R[0] - 0.1, p[1] - R[1] - 0.1, p[2] - R[2] - 0.1], [p[0] + R[0] + 0.1, p[1] + R[1] + 0.1, p[2] + R[2] + 0.1], a, 0.08);
  }
  let lo = 1e9, hi = -1e9;
  for (const [p, r] of blobs) { const q = typeof r === 'number' ? r : r[1]; lo = Math.min(lo, p[1] - q); hi = Math.max(hi, p[1] + q); }
  s.paint((x, y, z, c) => c.lerpColors(ca, cb, clamp((y - lo) / (hi - lo) + noise(x * 6, z * 6 + y * 5) * 0.25)));
  return s.build(0.085);
});

export const oliveLeaves = () => foliage('olive', [[[0, 2.5, 0], [0.95, 0.65, 0.9]], [[0.75, 2.15, 0.2], 0.55], [[-0.75, 2.25, -0.15], 0.6], [[0.1, 2.1, -0.7], 0.55], [[-0.15, 2.2, 0.7], 0.52]], 0x2f4632, 0x8fa476, 0.075);
export const oliveTrunk = () => cached('oliveT', () => new Sculpt()
  .cap([0, -0.2, 0], [0.12, 0.7, 0.04], 0.24, 0.16, 0x6b5546, 0.1).cap([0.12, 0.7, 0.04], [-0.1, 1.25, 0], 0.16, 0.13, 0x77604f, 0.1)
  .cap([-0.1, 1.2, 0], [0.6, 2, 0.15], 0.12, 0.07, 0x77604f, 0.1).cap([-0.1, 1.2, 0], [-0.65, 2.05, -0.1], 0.12, 0.07, 0x77604f, 0.1)
  .cap([-0.05, 1.2, 0], [0.05, 2.1, -0.4], 0.1, 0.06, 0x77604f, 0.1).build(0.065));
export const cypress = () => foliage('cyp', [[[0, 1.1, 0], [0.42, 1.0, 0.42]], [[0, 2.1, 0], [0.34, 1.2, 0.34]], [[0, 3.1, 0], [0.18, 0.9, 0.18]]], 0x1f3a33, 0x55785a, 0.06);
export const bush = () => foliage('bush', [[[0, 0.2, 0], [0.45, 0.32, 0.42]], [[0.35, 0.14, 0.12], 0.26], [[-0.32, 0.15, -0.1], 0.28]], 0x3f4c35, 0x9a9c6b, 0.055);

export const palmGeo = () => cached('palm', () => {
  const k = new Kit();
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = t * t * 0.55;
    k.cyl(0.13 - t * 0.03, 0.17 - t * 0.03, 0.46, i % 2 ? 0x7d644c : 0x8c7258, [x, i * 0.43 + 0.1, 0], [0, 0, -t * 0.22], 9);
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.2, up = i % 2 ? 0.25 : 0.55, L = 1.9;
    const g = new THREE.PlaneGeometry(0.5, L, 4, 8), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / L + 0.5, u = p.getX(j) / 0.25;
      const w = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.6 * 0.3 + 0.02;
      p.setXYZ(j, u * w, up * t * L * 0.9 - t * t * 1.5 - Math.abs(u) * w * 0.5, t * L * 0.9);
    }
    g.computeVertexNormals();
    k.add(g, i % 2 ? 0x4e6b43 : 0x67854f, [0.55, 3.72, 0], [0, a, 0]);
  }
  k.add(new THREE.SphereGeometry(0.2, 10, 8), 0x6b5138, [0.55, 3.72, 0]);
  return k.geo();
});
export const palmMat = paint({ rough: 0.8, rim: 0.35, grain: 0.3, scale: 6, sway: 0.012, double: true });

export const tuftGeo = (a: number, b: number) => cached('tuft' + a + b, () => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], r = rng(4), ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (let i = 0; i < 7; i++) {
    const t = r() * 6.28, d = r() * 0.16, x = Math.cos(t) * d, z = Math.sin(t) * d, h = 0.2 + r() * 0.24, w = 0.022, f = r() * 6.28;
    const dx = Math.cos(f) * w, dz = Math.sin(f) * w, lx = (r() - 0.5) * 0.2, lz = (r() - 0.5) * 0.2;
    const mx = x + lx * 0.4, mz = z + lz * 0.4;
    const P = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [mx + dx * 0.8, h * 0.6, mz + dz * 0.8], [mx - dx * 0.8, h * 0.6, mz - dz * 0.8], [x + lx, h, z + lz]];
    for (const q of [0, 1, 2, 0, 2, 3, 3, 2, 4]) {
      pos.push(...P[q]); nor.push(0, 1, 0);
      const c = ca.clone().lerp(cb, P[q][1] / 0.42); col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
});

/* ---------- made things ---------- */

const WIN = glow(0xffa94d, 2.1);
export interface House { group: THREE.Group; windows: THREE.Mesh; door: THREE.Vector3; lit(on: boolean): void }
export function house(w: number, h: number, d: number, o: { seed?: number; color?: number; dome?: boolean; upper?: boolean; stairs?: boolean; awning?: number; lit?: boolean; door?: number } = {}): House {
  const r = rng((o.seed ?? 1) * 131), base = o.color ?? [0xd9bd95, 0xcfae88, 0xe0caa6, 0xc9a684][Math.floor(r() * 4)];
  const k = new Kit(), win = new Kit(), wood = 0x5f4330, dark = 0x3a2a22;
  const block = (bw: number, bh: number, bd: number, x: number, y: number, z: number) => {
    k.box([bw, bh, bd], base, [x, y + bh / 2, z], [0, 0, 0], 0.12, 0.35);
    const t = 0.18, c = new THREE.Color(base).multiplyScalar(1.07);
    for (const s of [-1, 1]) {
      k.box([bw + 0.1, 0.32, t], c, [x, y + bh + 0.1, z + s * (bd / 2 - t / 2 + 0.03)], [0, 0, 0], 0.06);
      k.box([t, 0.32, bd + 0.1], c, [x + s * (bw / 2 - t / 2 + 0.03), y + bh + 0.1, z], [0, 0, 0], 0.06);
    }
    for (let i = 0; i < Math.floor(bw / 0.7); i++) k.cyl(0.055, 0.055, 0.3, wood, [x - bw / 2 + 0.4 + i * 0.7, y + bh - 0.22, z + bd / 2 + 0.08], [Math.PI / 2, 0, 0], 8);
  };
  block(w, h, d, 0, -0.3, 0);
  const arch = (aw: number, ah: number) => {
    const s = new THREE.Shape();
    s.moveTo(-aw / 2, 0); s.lineTo(-aw / 2, ah - aw / 2); s.absarc(0, ah - aw / 2, aw / 2, Math.PI, 0, true); s.lineTo(aw / 2, 0); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 10 });
  };
  const dx = o.door ?? 0, dz = d / 2;
  k.add(arch(1.12, 1.9), new THREE.Color(base).multiplyScalar(0.72), [dx, -0.05, dz - 0.03]);
  k.add(arch(0.92, 1.76), wood, [dx, -0.05, dz + 0.02]);
  for (const s of [-1, 0, 1]) k.box([0.025, 1.45, 0.03], dark, [dx + s * 0.22, 0.7, dz + 0.12], [0, 0, 0], 0.005);
  k.add(new THREE.SphereGeometry(0.045, 8, 6), 0xc09a50, [dx + 0.3, 0.85, dz + 0.15]);
  k.box([1.4, 0.16, 0.5], 0xa8937c, [dx, 0.0, dz + 0.28], [0, 0, 0], 0.05);
  const window = (x: number, y: number, z: number, ry = 0) => {
    const f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    k.add(arch(0.62, 0.86), new THREE.Color(base).multiplyScalar(0.7), [x - f.x * 0.03, y - 0.06, z - f.z * 0.03], [0, ry, 0]);
    win.add(arch(0.44, 0.68), 0xffffff, [x + f.x * 0.0, y + 0.02, z + f.z * 0.0], [0, ry, 0], [1, 1, 1.05]);
    k.box([0.035, 0.66, 0.05], wood, [x + f.x * 0.12, y + 0.35, z + f.z * 0.12], [0, ry, 0], 0.01);
    k.box([0.44, 0.035, 0.05], wood, [x + f.x * 0.12, y + 0.35, z + f.z * 0.12], [0, ry, 0], 0.01);
  };
  for (const s of [-1, 1]) if (Math.abs(s * w * 0.32 - dx) > 1) window(s * w * 0.32, h * 0.38, dz);
  window(w / 2, h * 0.4, 0, Math.PI / 2); window(-w / 2, h * 0.4, 0.2, -Math.PI / 2);
  if (o.upper) {
    const uw = w * 0.6, uh = h * 0.72, ud = d * 0.75, ux = -w * 0.18;
    block(uw, uh, ud, ux, h - 0.3, -d * 0.1);
    window(ux - uw * 0.22, h + 0.35, -d * 0.1 + ud / 2); window(ux + uw * 0.22, h + 0.35, -d * 0.1 + ud / 2);
  }
  if (o.dome) k.add(new THREE.SphereGeometry(Math.min(w, d) * 0.33, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Color(base).multiplyScalar(1.06), [w * (o.upper ? 0.27 : 0), h - 0.25, 0], [0, 0, 0], [1, 0.85, 1]);
  if (o.stairs) for (let i = 0; i < 8; i++) k.box([0.95, 0.3 + i * (h / 8), 0.42], new THREE.Color(base).multiplyScalar(0.93), [w / 2 + 0.45, (0.3 + i * (h / 8)) / 2 - 0.2, d / 2 - 0.3 - i * 0.42], [0, 0, 0], 0.04, 0.3);
  if (o.awning) {
    for (let i = 0; i < 7; i++) k.box([0.31, 0.04, 1.35], i % 2 ? 0xe9dcc0 : o.awning, [dx - 0.93 + i * 0.31, 2.2, dz + 0.66], [0.32, 0, 0], 0.015);
    for (const s of [-1, 1]) k.cyl(0.04, 0.05, 2.1, wood, [dx + s * 1.0, 0.95, dz + 1.25], [0, 0, 0], 8);
  }
  const group = new THREE.Group(), windows = win.mesh(WIN.clone(), false), mat = windows.material as THREE.MeshBasicMaterial;
  group.add(k.mesh(), windows);
  const on = mat.color.clone(), off = new THREE.Color(0x1b2036);
  const lit = (b: boolean) => { mat.color.copy(b ? on : off); };
  lit(o.lit ?? true);
  return { group, windows, door: new THREE.Vector3(dx, 0, dz + 0.9), lit };
}

export function lantern(power = 9, range = 11, shadow = false) {
  const g = new THREE.Group(), k = new Kit(), m = 0x4a3524;
  k.cyl(0.085, 0.1, 0.04, m, [0, 0, 0]).cyl(0.02, 0.095, 0.09, m, [0, 0.25, 0]);
  for (let i = 0; i < 4; i++) k.cyl(0.009, 0.009, 0.22, m, [Math.cos(i * 1.57 + 0.78) * 0.08, 0.11, Math.sin(i * 1.57 + 0.78) * 0.08], [0, 0, 0], 5);
  k.add(new THREE.TorusGeometry(0.045, 0.008, 6, 14), m, [0, 0.33, 0]);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), glow(0xffb45a, 5));
  flame.scale.y = 1.5; flame.position.y = 0.11;
  const light = new THREE.PointLight(0xffa553, power, range, 1.7);
  light.position.y = 0.15;
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.004; light.shadow.normalBias = 0.05; }
  g.add(k.mesh(MAT.prop, false), flame, light);
  return { group: g, light, flame, power, update(t: number, f = 1) {
    light.intensity = this.power * f * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 7.3));
    flame.scale.set(f, 1.5 * f * (0.95 + 0.08 * Math.sin(t * 13)), f);
  } };
}

export function jar(color = 0xb5673f) {
  return new Kit().lathe([[0, 0], [0.13, 0], [0.2, 0.12], [0.22, 0.24], [0.16, 0.38], [0.085, 0.45], [0.08, 0.5], [0.115, 0.55], [0.085, 0.55], [0, 0.5]], color)
    .add(new THREE.TorusGeometry(0.075, 0.018, 6, 14, Math.PI), color, [0.14, 0.42, 0], [0, 0, -1.3])
    .add(new THREE.TorusGeometry(0.075, 0.018, 6, 14, Math.PI), color, [-0.14, 0.42, 0], [0, 0, 1.3])
    .add(new THREE.TorusGeometry(0.212, 0.012, 6, 24), 0xeaccA0, [0, 0.27, 0], [Math.PI / 2, 0, 0]).mesh();
}

export function scrollMesh() {
  const k = new Kit().cyl(0.075, 0.075, 0.52, 0xf4e4bd, [0, 0, 0], [0, 0, Math.PI / 2], 16).cyl(0.03, 0.03, 0.68, 0x7a4a2c, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.05, 10, 8), 0xc9963f, [s * 0.35, 0, 0]);
  k.cyl(0.082, 0.082, 0.07, 0xa83a30, [0, 0, 0], [0, 0, Math.PI / 2], 16);
  return k.mesh();
}

export function straw(spread = 1, n = 60, seed = 1) {
  const k = new Kit(), r = rng(seed * 11 + 5), g = new THREE.CylinderGeometry(0.012, 0.012, 1, 4);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * spread, y = 0.02 + r() * 0.16 * (1.2 - d / spread);
    k.add(g, r() > 0.5 ? 0xe2bf6a : 0xc99f4c, [Math.cos(a) * d, y, Math.sin(a) * d], [Math.PI / 2 + (r() - 0.5) * 0.7, 0, r() * 6.28], [1, 0.3 + r() * 0.3, 1]);
  }
  return k.mesh(MAT.prop, false);
}

export function hayBale() {
  const k = new Kit().box([0.8, 0.42, 0.46], 0xd2aa55, [0, 0.21, 0], [0, 0, 0], 0.09, 0.3), r = rng(8), g = new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4);
  for (let i = 0; i < 46; i++) k.add(g, r() > 0.5 ? 0xeccb78 : 0xb98f42, [(r() - 0.5) * 0.76, 0.42 * (r() > 0.4 ? 1 : r()), (r() - 0.5) * 0.44], [r() * 3, r() * 3, r() * 3]);
  for (const s of [-1, 1]) k.box([0.035, 0.45, 0.49], 0x7a5a34, [s * 0.22, 0.21, 0], [0, 0, 0], 0.01);
  return k.mesh();
}

export function manger(withStraw = true) {
  const g = new THREE.Group(), k = new Kit(), w = 0x7a5538, w2 = 0x8e6644;
  for (const s of [-1, 1]) {
    k.box([0.07, 0.86, 0.09], w, [s * 0.4, 0.3, 0], [0.75, 0, 0], 0.02).box([0.07, 0.86, 0.09], w, [s * 0.4, 0.3, 0], [-0.75, 0, 0], 0.02);
    for (let i = 0; i < 3; i++) k.box([1.0, 0.13, 0.035], i % 2 ? w : w2, [0, 0.4 + i * 0.1, s * (0.1 + i * 0.085)], [s * 0.72, 0, 0], 0.015);
    k.box([0.04, 0.24, 0.42], w2, [s * 0.47, 0.5, 0], [0, 0, 0], 0.02);
  }
  g.add(k.mesh());
  if (withStraw) { const s = straw(0.4, 60, 3); s.scale.set(1.1, 1, 0.62); s.position.y = 0.52; g.add(s); }
  return g;
}

export function cart(load: 'hay' | 'goods' = 'goods') {
  const g = new THREE.Group(), k = new Kit(), w = 0x79563a;
  k.box([1.5, 0.1, 2.1], w, [0, 0.72, 0], [0, 0, 0], 0.03);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) k.box([0.06, 0.16, 2.1], 0x8d6747, [s * 0.74, 0.88 + i * 0.2, 0], [0, 0, 0], 0.02);
    for (let i = 0; i < 4; i++) k.box([0.07, 0.6, 0.07], w, [s * 0.74, 0.98, -0.95 + i * 0.63], [0, 0, 0], 0.02);
    k.box([0.08, 0.08, 1.5], w, [s * 0.45, 0.66, 1.7], [0.12, 0, 0], 0.02);
  }
  if (load === 'hay') for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.62, 12, 8), 0xd4ad58, [(i - 1) * 0.32, 0.98, (i % 2) * 0.6 - 0.35], [0, i, 0], [1, 0.62, 1.05]);
  else k.box([0.7, 0.5, 0.6], 0x9a7450, [-0.3, 1.03, -0.5]).lathe([[0, 0], [0.18, 0], [0.26, 0.24], [0.1, 0.5], [0.13, 0.56]], 0xb5673f, [0.35, 0.78, -0.5]).add(new THREE.SphereGeometry(0.34, 12, 9), 0xcdb48c, [0.05, 0.98, 0.4], [0, 0, 0], [1.1, 0.8, 1]);
  g.add(k.mesh());
  const wheels: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const wk = new Kit().add(new THREE.TorusGeometry(0.48, 0.06, 8, 24), 0x66482f).cyl(0.1, 0.1, 0.16, 0x4c3525, [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) wk.box([0.06, 0.92, 0.05], w, [0, 0, 0], [0, 0, (i * Math.PI) / 4], 0.01);
    const m = wk.mesh(); m.rotation.y = Math.PI / 2;
    const h = new THREE.Group(); h.position.set(s * 0.88, 0.5, 0); h.add(m); g.add(h); wheels.push(m);
  }
  return { group: g, wheels };
}

export function well() {
  const k = new Kit(), r = rng(5);
  for (let y = 0; y < 3; y++) for (let i = 0; i < 12; i++) {
    const a = ((i + y * 0.5) / 12) * Math.PI * 2;
    k.box([0.5, 0.27, 0.26], [0xa89480, 0xb8a48e, 0x97846f][Math.floor(r() * 3)], [Math.cos(a) * 0.85, 0.12 + y * 0.26, Math.sin(a) * 0.85], [0, -a + Math.PI / 2, 0], 0.06);
  }
  k.cyl(0.78, 0.78, 0.02, 0x14263c, [0, 0.45, 0], [0, 0, 0], 24);
  for (const s of [-1, 1]) k.box([0.12, 2.1, 0.12], 0x6b4a32, [s * 0.95, 1.05, 0], [0, 0, 0], 0.03);
  k.cyl(0.07, 0.07, 2.1, 0x7d5a3e, [0, 1.75, 0], [0, 0, Math.PI / 2], 10).cyl(0.13, 0.13, 0.5, 0xbfa273, [0, 1.75, 0], [0, 0, Math.PI / 2], 12).cyl(0.012, 0.012, 0.7, 0xbfa273, [0, 1.4, 0.1]);
  for (const s of [-1, 1]) k.box([2.4, 0.06, 0.85], 0x7a5a40, [0, 2.25, s * 0.34], [s * 0.6, 0, 0], 0.02);
  k.lathe([[0, 0], [0.13, 0], [0.17, 0.26], [0.15, 0.26], [0, 0.05]], 0x74543a, [0, 0.85, 0.1]);
  return k.mesh();
}

export function campfire() {
  const g = new THREE.Group(), k = new Kit();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; k.add(rockGeo((i % 3) + 1), 0xffffff, [Math.cos(a) * 0.55, -0.04, Math.sin(a) * 0.55], [0, a, 0], 0.27); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; k.cyl(0.05, 0.065, 0.8, 0x4c3324, [Math.cos(a) * 0.16, 0.17, Math.sin(a) * 0.16], [Math.sin(a) * 0.9, 0, -Math.cos(a) * -0.9], 8); }
  g.add(k.mesh());
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 u;void main(){u=uv;vec4 m=modelViewMatrix*vec4(0,position.y,0,1);m.x+=position.x;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 u;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=vec2(u.x-.5,u.y);float q=n(vec2(p.x*6.,p.y*4.-t*3.))*.6+n(vec2(p.x*13.,p.y*9.-t*5.))*.4;
      p.x+=(q-.5)*.35*p.y;float w=.24*sqrt(max(p.y,0.)+.02)*(1.-p.y)*2.1;float a=smoothstep(w,w*.25,abs(p.x))*smoothstep(1.,.35,p.y+q*.45)*smoothstep(0.,.06,p.y);
      vec3 c=mix(vec3(1.,.28,.05),vec3(1.,.85,.4),smoothstep(.35,1.,a*(1.2-p.y)));gl_FragColor=vec4(c*3.*a,a);}`,
  });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), mat); f.position.y = 0.68;
  const l = new THREE.PointLight(0xffa866, 13, 14, 1.5); l.position.y = 0.9;
  g.add(f, l);
  return { group: g, light: l, update(t: number) { mat.uniforms.t.value = t; l.intensity = 13 * (0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.7)); } };
}

/** The stable: an open timber shelter built against a rock face. */
export function stable() {
  const g = new THREE.Group(), k = new Kit(), w = [0x6e4e36, 0x7d5a3f, 0x5f422d], r = rng(21);
  const post = (x: number, z: number, h: number) => k.cyl(0.1, 0.13, h, w[Math.floor(r() * 3)], [x, h / 2 - 0.1, z], [0, r() * 3, 0], 9);
  for (const x of [-2.7, 2.7]) { post(x, 1.7, 3.0); post(x, -1.7, 2.6); }
  post(0, -1.7, 2.9);
  k.box([6.1, 0.18, 0.2], w[0], [0, 2.86, 1.7], [0, 0, 0], 0.04).box([6.1, 0.18, 0.2], w[2], [0, 2.5, -1.7], [0, 0, 0], 0.04);
  for (const x of [-2.7, 2.7]) k.box([0.16, 0.16, 3.6], w[1], [x, 2.68, 0], [-0.1, 0, 0], 0.03);
  for (const s of [-1, 1]) k.box([0.1, 1.1, 0.1], w[1], [s * 2.35, 2.45, 1.7], [0, 0, s * -0.8], 0.02);
  for (let i = 0; i < 17; i++) k.box([0.4, 0.06, 4.3 + r() * 0.3], w[Math.floor(r() * 3)], [-3.2 + i * 0.4, 2.86 + r() * 0.03, 0.05], [-0.1, (r() - 0.5) * 0.02, (r() - 0.5) * 0.04], 0.02);
  for (let i = 0; i < 9; i++) if (i !== 5) k.box([5.4, 0.26, 0.05], w[Math.floor(r() * 3)], [0, 0.1 + i * 0.28, -1.72], [0, 0, (r() - 0.5) * 0.008], 0.02);
  for (const x of [-2.72, 2.72]) for (let i = 0; i < 5; i++) k.box([0.05, 0.24, 3.3], w[Math.floor(r() * 3)], [x, 0.1 + i * 0.28, 0], [0, 0, 0], 0.02);
  g.add(k.mesh());
  const th = straw(3.6, 150, 9); th.position.y = 2.95; th.rotation.x = -0.1; th.scale.z = 0.62; g.add(th);
  return g;
}

/** Soft shaft of light over whatever the player should walk to next. */
export function beacon(color = 0xffd68a) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 } },
    vertexShader: `varying float y;varying float e;void main(){y=uv.y;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(p.xyz)));gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float y;varying float e;uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c*1.4,a*pow(max(1.-y,0.),2.2)*pow(max(e,0.),1.6)*.42);}`,
  });
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 5, 28, 1, true), m); cyl.position.y = 2.5;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.66, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.8, depthWrite: false }));
  ring.position.y = 0.06;
  g.add(cyl, ring);
  return { group: g, ring, mat: m };
}

/** A skyline of little lit houses, for the far distance. */
export function skyline(n: number, spread: number, seed = 3) {
  const g = new THREE.Group(), k = new Kit(), win = new Kit(), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (r() - 0.5) * 2, x = t * spread, z = (r() - 0.5) * spread * 0.45, y = (1 - t * t) * spread * 0.2 - Math.abs(z) * 0.1;
    const w = 2.2 + r() * 2.6, h = 2 + r() * 2.8, d = 2.2 + r() * 2;
    k.box([w, h + 3, d], [0xb79a7c, 0xa88a70, 0xc4a98a][Math.floor(r() * 3)], [x, y + h / 2 - 1.5, z], [0, (r() - 0.5) * 0.5, 0], 0.1, 0.3);
    if (r() > 0.72) k.add(new THREE.SphereGeometry(w * 0.36, 14, 8, 0, 6.3, 0, 1.6), 0xc4a98a, [x, y + h, z]);
    for (let j = 0; j < 3; j++) if (r() > 0.35) win.box([0.3, 0.45, 0.1], 0xffffff, [x + (j - 1) * w * 0.28, y + h * (0.35 + r() * 0.4), z + d / 2 + 0.2]);
  }
  k.add(new THREE.SphereGeometry(1, 40, 20), 0x7d6f58, [0, -3, 0], [0, 0, 0], [spread * 1.3, spread * 0.2 + 3.2, spread * 0.62]);
  for (let i = 0; i < n / 4; i++) k.add(cypress(), 0xffffff, [(r() - 0.5) * 2 * spread, 0, spread * 0.24 * r()], [0, r() * 6, 0], 1 + r() * 0.5);
  g.add(k.mesh(MAT.prop, false), win.mesh(glow(0xffa94d, 2.4), false));
  return g;
}
export { fbm };
