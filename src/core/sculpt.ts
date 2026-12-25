import * as THREE from 'three';
import { clamp } from './math';

type V3 = [number, number, number];
type Dist = (x: number, y: number, z: number) => number;
interface Prim { f: Dist; c: THREE.Color; k: number; cut?: boolean }

/**
 * A tiny digital-clay sculptor. Shapes are blended together as distance fields
 * and then turned into one smooth mesh, with colour and soft occlusion baked
 * into the vertices. All people and animals in the game are made this way.
 */
export class Sculpt {
  private prims: Prim[] = [];
  private min = new THREE.Vector3(1e9, 1e9, 1e9);
  private max = new THREE.Vector3(-1e9, -1e9, -1e9);
  private painter?: (x: number, y: number, z: number, c: THREE.Color) => void;

  private grow(x: number, y: number, z: number, r: number) {
    this.min.min(new THREE.Vector3(x - r, y - r, z - r));
    this.max.max(new THREE.Vector3(x + r, y + r, z + r));
  }

  ell(p: V3, r: V3 | number, c: THREE.ColorRepresentation, k = 0.05, rotX = 0, rotZ = 0): this {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    this.prims.push({ f: ellipsoid(p, [rx, ry, rz], rotX, rotZ), c: new THREE.Color(c), k });
    this.grow(p[0], p[1], p[2], Math.max(rx, ry, rz));
    return this;
  }

  /** Tapered capsule from a to b. */
  cap(a: V3, b: V3, ra: number, rb: number, c: THREE.ColorRepresentation, k = 0.05): this {
    const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az;
    const l2 = dx * dx + dy * dy + dz * dz || 1e-6;
    this.prims.push({
      f: (x, y, z) => {
        const px = x - ax, py = y - ay, pz = z - az;
        const t = clamp((px * dx + py * dy + pz * dz) / l2);
        return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
      },
      c: new THREE.Color(c), k,
    });
    this.grow(a[0], a[1], a[2], ra);
    this.grow(b[0], b[1], b[2], rb);
    return this;
  }

  /** Horizontal ring. */
  ring(p: V3, R: number, r: number, c: THREE.ColorRepresentation, k = 0.02, squash = 1): this {
    this.prims.push({
      f: (x, y, z) => Math.hypot(Math.hypot(x - p[0], (z - p[2]) * squash) - R, y - p[1]) - r,
      c: new THREE.Color(c), k,
    });
    this.grow(p[0], p[1], p[2], R + r);
    return this;
  }

  fn(f: Dist, min: V3, max: V3, c: THREE.ColorRepresentation, k = 0.05): this {
    this.prims.push({ f, c: new THREE.Color(c), k });
    this.min.min(new THREE.Vector3(...min));
    this.max.max(new THREE.Vector3(...max));
    return this;
  }

  cutEll(p: V3, r: V3, k = 0.03): this {
    this.prims.push({ f: ellipsoid(p, r, 0, 0), c: new THREE.Color(), k, cut: true });
    return this;
  }

  paint(fn: (x: number, y: number, z: number, c: THREE.Color) => void): this {
    this.painter = fn;
    return this;
  }

  private dist(x: number, y: number, z: number, col?: THREE.Color) {
    let d = 1e9;
    for (const p of this.prims) {
      const di = p.f(x, y, z);
      if (p.cut) {
        const h = Math.max(p.k - Math.abs(d + di), 0) / p.k;
        d = Math.max(d, -di) + h * h * p.k * 0.25;
        continue;
      }
      if (col) {
        if (d > 1e8) col.copy(p.c);
        else col.lerp(p.c, clamp(0.5 + (d - di) / 0.03));
      }
      const h = Math.max(p.k - Math.abs(d - di), 0) / p.k;
      d = Math.min(d, di) - h * h * p.k * 0.25;
    }
    return d;
  }

  build(cell = 0.035): THREE.BufferGeometry {
    const pad = cell * 2;
    const ox = this.min.x - pad, oy = this.min.y - pad, oz = this.min.z - pad;
    const nx = Math.ceil((this.max.x + pad - ox) / cell) + 1;
    const ny = Math.ceil((this.max.y + pad - oy) / cell) + 1;
    const nz = Math.ceil((this.max.z + pad - oz) / cell) + 1;
    const D = new Float32Array(nx * ny * nz);
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
      D[at(i, j, k)] = this.dist(ox + i * cell, oy + j * cell, oz + k * cell);

    const vid = new Int32Array(nx * ny * nz).fill(-1);
    const pos: number[] = [];
    // One vertex per cell that the surface passes through (naive surface nets).
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let n = 0, sx = 0, sy = 0, sz = 0;
      const edge = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
        const a = D[at(i + ax, j + ay, k + az)], b = D[at(i + bx, j + by, k + bz)];
        if (a < 0 === b < 0) return;
        const t = a / (a - b);
        sx += ax + (bx - ax) * t; sy += ay + (by - ay) * t; sz += az + (bz - az) * t; n++;
      };
      edge(0, 0, 0, 1, 0, 0); edge(0, 1, 0, 1, 1, 0); edge(0, 0, 1, 1, 0, 1); edge(0, 1, 1, 1, 1, 1);
      edge(0, 0, 0, 0, 1, 0); edge(1, 0, 0, 1, 1, 0); edge(0, 0, 1, 0, 1, 1); edge(1, 0, 1, 1, 1, 1);
      edge(0, 0, 0, 0, 0, 1); edge(1, 0, 0, 1, 0, 1); edge(0, 1, 0, 0, 1, 1); edge(1, 1, 0, 1, 1, 1);
      if (!n) continue;
      vid[at(i, j, k)] = pos.length / 3;
      pos.push(ox + (i + sx / n) * cell, oy + (j + sy / n) * cell, oz + (k + sz / n) * cell);
    }

    const idx: number[] = [];
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = D[at(i, j, k)] < 0;
      if (s !== D[at(i + 1, j, k)] < 0)
        quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
      if (s !== D[at(i, j + 1, k)] < 0)
        quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
      if (s !== D[at(i, j, k + 1)] < 0)
        quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
    }

    const count = pos.length / 3;
    const nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const c = new THREE.Color(), e = cell * 0.6;
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      let gx = this.dist(x + e, y, z) - this.dist(x - e, y, z);
      let gy = this.dist(x, y + e, z) - this.dist(x, y - e, z);
      let gz = this.dist(x, y, z + e) - this.dist(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1;
      gx /= l; gy /= l; gz /= l;
      nor.set([gx, gy, gz], v * 3);
      this.dist(x, y, z, c);
      this.painter?.(x, y, z, c);
      const a1 = clamp(this.dist(x + gx * 0.06, y + gy * 0.06, z + gz * 0.06) / 0.06);
      const a2 = clamp(this.dist(x + gx * 0.18, y + gy * 0.18, z + gz * 0.18) / 0.18);
      const ao = 0.5 + 0.5 * a1 * (0.45 + 0.55 * a2);
      col.set([c.r * ao, c.g * ao, c.b * ao], v * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
}

function ellipsoid(p: V3, r: V3, rotX: number, rotZ: number): Dist {
  const cx = Math.cos(rotX), sx = Math.sin(rotX), cz = Math.cos(rotZ), sz = Math.sin(rotZ);
  const m = Math.min(...r);
  return (x, y, z) => {
    let px = x - p[0], py = y - p[1], pz = z - p[2];
    if (rotX) { const t = cx * py + sx * pz; pz = -sx * py + cx * pz; py = t; }
    if (rotZ) { const t = cz * px + sz * py; py = -sz * px + cz * py; px = t; }
    const a = px / r[0], b = py / r[1], c = pz / r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c);
    if (k0 < 1e-4) return -m;
    const k1 = Math.hypot(a / r[0], b / r[1], c / r[2]);
    return (k0 * (k0 - 1)) / k1;
  };
}

const cache = new Map<string, THREE.BufferGeometry>();
/** Geometry is sculpted once and then shared for the rest of the session. */
export function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) { g = make(); g.userData.shared = true; cache.set(key, g); }
  return g;
}
