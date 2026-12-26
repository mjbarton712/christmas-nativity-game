import * as THREE from 'three';
import { audio } from '../core/audio';
import type { Engine } from '../core/engine';
import type { Input } from '../core/input';
import { clamp, damp, dampAngle, lerp, rng } from '../core/math';
import { save, type ChapterId } from '../core/save';
import { chapter } from '../content/story';
import { ui } from '../ui/ui';
import { Figure, type LookName } from '../actors/figure';
import { Animal } from '../actors/animals';
import { Sky, type Mood } from '../world/sky';
import { Motes, Sparks } from '../world/fx';
import { MAT } from '../world/materials';
import { beacon, scatter, scrollMesh, type Spot } from '../world/kit';

type Collider = { x: number; z: number; r: number } | { x: number; z: number; hw: number; hd: number; rot: number };
interface Interact { label: string; pos: () => THREE.Vector3; r: number; fn: () => void; lift: number }
interface Pickup { obj: THREE.Object3D; y: number; r: number; fn: () => void; spin: boolean }
export interface Ctx { engine: Engine; input: Input }
const NAMES: Partial<Record<LookName, string>> = { mary: 'Mary', joseph: 'Joseph', innkeeper: 'Innkeeper', shepherd: 'Young shepherd', shepherd2: 'Old shepherd', shepherd3: 'Shepherd', melchior: 'Melchior', caspar: 'Caspar', balthazar: 'Balthazar', traveller: 'Old traveller', woman: 'Woman', elder: 'Old man', angel: 'Angel' };

/** Everything a chapter needs: a world, a player, a follow camera, and scripting helpers. */
export abstract class Level {
  scene = new THREE.Scene();
  sky!: Sky;
  sparks = new Sparks();
  t = 0; dt = 0; dead = false; playing = false;
  player!: Figure; canMove = false; moveSpeed = 4.1;
  cast: Partial<Record<LookName, Figure>> = {};
  actors: { update(dt: number): void }[] = [];
  motes: Motes[] = [];
  r: () => number;
  view = { yaw: 0, pitch: 0.46, dist: 10.5, lift: 1.15, fov: 38, ahead: 1.1 };
  private colliders: Collider[] = [];
  private interacts: Interact[] = []; protected pickups: Pickup[] = [];
  private waits: { ok: () => boolean; res: () => void }[] = [];
  private shot: { pos: THREE.Vector3; look: THREE.Vector3; fov: number; rate: number } | null = null;
  private cp = new THREE.Vector3(); private cl = new THREE.Vector3(); private cut = true;
  private vel = new THREE.Vector2(); private shakeT = 0;
  private marker = beacon(); private target: (() => THREE.Vector3) | null = null;
  near: Interact | null = null;
  /** What the touch button does this frame. Set it every frame while it should show. */
  protected btn: string | null = null;
  abstract id: ChapterId | 'title';

  constructor(public ctx: Ctx, seed = 1) { this.r = rng(seed); }
  abstract build(step: () => Promise<void>): Promise<void>;
  abstract run(): Promise<void>;
  tick(_dt: number) {}
  ground(_x: number, _z: number) { return 0; }
  bound(_p: THREE.Vector3) {}

  start(mood: Mood) {
    this.sky = new Sky(this.scene, mood);
    if (this.ctx.engine.low) this.sky.sun.shadow.mapSize.set(1024, 1024);
    this.marker.group.visible = false;
    this.scene.add(this.sparks.points, this.marker.group);
  }

  /* ---- building ---- */
  v(x: number, z: number, y = 0) { return new THREE.Vector3(x, this.ground(x, z) + y, z); }
  put<T extends THREE.Object3D>(o: T, x: number, z: number, ry = 0, s = 1, dy = 0): T {
    o.position.set(x, this.ground(x, z) + dy, z); o.rotation.y = ry; if (s !== 1) o.scale.setScalar(s);
    this.scene.add(o); return o;
  }
  person(n: LookName, x: number, z: number, heading = 0) {
    const f = new Figure(n); f.snap(x, this.ground(x, z), z, heading); this.scene.add(f.root); this.cast[n] = f; this.actors.push(f); return f;
  }
  beast(a: Animal, x: number, z: number, heading = 0) { a.snap(x, this.ground(x, z), z, heading); this.scene.add(a.root); this.actors.push(a); return a; }
  solid(x: number, z: number, r: number) { const c = { x, z, r }; this.colliders.push(c); return c; }
  /** Frees the ground under something that has moved away. */
  unsolid(...gone: Collider[]) { this.colliders = this.colliders.filter((c) => !gone.includes(c)); }
  wall(x: number, z: number, w: number, d: number, rot: number) { this.colliders.push({ x, z, hw: w / 2, hd: d / 2, rot }); }
  spots(n: number, make: () => Spot | null) { const o: Spot[] = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const s = make(); if (s) o.push(s); } return o; }
  scatter(geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], cast = true, tilt = 0) { if (!spots.length) return; const m = scatter(geo, mat, spots, cast, tilt); this.scene.add(m); return m; }
  addMotes(m: Motes) { this.motes.push(m); this.scene.add(m.points); return m; }
  followPlayer(f: Figure, x?: number, z?: number) { this.player = f; f.onStep = () => audio.sfx('step'); if (x !== undefined) f.snap(x, this.ground(x, z!), z!, f.heading); }

  /* ---- scripting ---- */
  /** Waits for something outside the level, and never returns if the level has been left meanwhile. */
  outside<T>(p: Promise<T>) { return new Promise<T>((res) => void p.then((v) => { if (!this.dead) res(v); })); }
  until(ok: () => boolean) { return new Promise<void>((res) => this.waits.push({ ok, res })); }
  wait(s: number) { const end = this.t + s; return this.until(() => this.t >= end); }
  /** Runs fn with 0..1 over s seconds. */
  async tween(s: number, fn: (k: number) => void) { const a = this.t; await this.until(() => { const k = clamp((this.t - a) / s); fn(k * k * (3 - 2 * k)); return k >= 1; }); }
  interact(label: string, pos: THREE.Vector3 | (() => THREE.Vector3), r = 2, lift = 1.9): Promise<void> {
    return new Promise((res) => {
      const it: Interact = { label, pos: typeof pos === 'function' ? pos : () => pos, r, lift, fn: () => { this.interacts = this.interacts.filter((i) => i !== it); res(); } };
      this.interacts.push(it);
    });
  }
  mark(p: THREE.Vector3 | (() => THREE.Vector3) | null) { this.target = p ? (typeof p === 'function' ? p : () => p) : null; }
  /** Walk to a marked spot and press the action button. */
  async go(label: string, p: THREE.Vector3, r = 2) { this.mark(p); await this.interact(label, p, r); this.mark(null); }
  async reach(p: THREE.Vector3, r = 2) { this.mark(p); await this.until(() => Math.hypot(this.player.pos.x - p.x, this.player.pos.z - p.z) < r); this.mark(null); }
  pickup(obj: THREE.Object3D, fn: () => void, r = 1.15, spin = true) { this.pickups.push({ obj, y: obj.position.y, r, fn, spin }); }
  placeScrolls(at: [number, number][]) {
    const c = save.chapter(this.id as ChapterId), all = chapter(this.id as ChapterId).scrolls;
    ui.found(c.scrolls.length, 3);
    at.forEach(([x, z], i) => {
      const g = new THREE.Group(); const m = scrollMesh(); m.rotation.z = 0.35; m.scale.setScalar(1.15); g.add(m);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xffd28a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: c.scrolls.includes(i) ? 0.25 : 0.7 })); halo.scale.setScalar(1.9); g.add(halo);
      this.put(g, x, z, 0, 1, 0.85);
      this.pickup(g, async () => {
        this.sparks.emit(g.position, 34, 0xffd68a, { speed: 2.2 }); audio.sfx('scroll');
        if (!c.scrolls.includes(i)) { c.scrolls.push(i); save.write(); }
        ui.found(c.scrolls.length, 3);
        const was = this.canMove; this.canMove = false; this.playing = false;
        await this.outside(ui.scroll(all[i])); this.playing = true; this.canMove = was; this.ctx.input.flush();
      }, 1.3);
    });
  }
  headOf(f: Figure) { return f.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)); }
  /** Camera framing on one person. */
  frame(f: Figure, side = 0.5, dist = 3.5, up = 0.25, cut = false) {
    if (this.ctx.engine.camera.aspect < 0.8) dist *= 1.5;
    const h = this.headOf(f), a = f.root.getWorldQuaternion(new THREE.Quaternion()), solid = this.blockers(f), sg = Math.sign(side) || 1, s0 = Math.abs(side);
    const place = (s: number, far: number) => { const p = h.clone().addScaledVector(new THREE.Vector3(Math.sin(s), 0, Math.cos(s)).applyQuaternion(a), far); p.y += up; p.y = Math.max(p.y, this.ground(p.x, p.z) + 0.5); return p; };
    // Start with the angle asked for, then swing round until nothing stands between the camera and the speaker.
    // A staff in front of the face counts as a small fault, so any clear angle beats it.
    const rod = f.staff?.visible ? f.staff.getWorldPosition(new THREE.Vector3()) : null, rate = (p: THREE.Vector3) => { const x = p.x - h.x, z = p.z - h.z, l = Math.hypot(x, z), near = !!rod && (rod.x - h.x) * x + (rod.z - h.z) * z > 0 && Math.abs((rod.x - h.x) * z - (rod.z - h.z) * x) / l < 0.24; return this.clearance(h, p, solid) - (near ? 0.04 : 0); };
    let pos = place(side, dist), best = rate(pos);
    for (const s of [-s0, s0 + 0.35, -s0 - 0.35, s0 + 0.7, -s0 - 0.7, s0 + 1, -s0 - 1, s0 + 1.3, -s0 - 1.3]) { if (best >= 1) break; const p = place(s * sg, dist), c = rate(p); if (c > best + 0.02) { best = c; pos = p; } }
    if (best < 0.95) pos.lerpVectors(h, pos, Math.max(0.3, best * 0.85));
    const at = h.clone().add(new THREE.Vector3(0, -0.5, 0));
    if (cut) { this.cp.copy(pos); this.cl.copy(at); this.ctx.engine.camera.fov = 34; pos.lerp(at, 0.1); }
    this.look(pos, at, 34, cut ? 0.45 : 3.2);
  }
  /** Everything solid enough to spoil a shot of this person. */
  private blockers(f: Figure) {
    const out: THREE.Object3D[] = [], walk = (o: THREE.Object3D) => {
      if (!o.visible || o === f.root) return; const m = o as THREE.InstancedMesh, mat = m.material as THREE.Material;
      if (m.isMesh && !mat.transparent && mat.depthWrite && mat.side !== THREE.BackSide && mat !== MAT.ground && mat !== MAT.dune && mat !== MAT.grass && !(m.isInstancedMesh && m.count > 200)) out.push(o);
      o.children.forEach(walk);
    };
    this.scene.updateMatrixWorld(); walk(this.scene); return out;
  }
  /** How far a camera at `pos` can see toward someone's head and shoulders, from 0 to 1. */
  clearance(h: THREE.Vector3, pos: THREE.Vector3, solid: THREE.Object3D[]) {
    const ray = new THREE.Raycaster(), side = new THREE.Vector3(pos.z - h.z, 0, h.x - pos.x).normalize(); let k = 1;
    for (const [x, y] of [[0, 0], [0.09, -0.06], [-0.09, -0.06], [0.2, 0], [-0.2, 0], [0, -0.5]]) {
      const from = h.clone().addScaledVector(side, x); from.y += y; const to = pos.clone().sub(from), d = to.length(); ray.set(from, to.normalize()); ray.far = d + 0.35;
      const hit = ray.intersectObjects(solid, false)[0]; if (hit) k = Math.min(k, hit.distance / (d + 0.36));
    }
    return k;
  }
  look(pos: THREE.Vector3, look: THREE.Vector3, fov = 38, rate = 2.4) { this.shot = { pos, look, fov, rate }; }
  release() { this.shot = null; }
  snapCamera() { this.cut = true; }
  shake(s: number) { if (!save.data.calm) this.shakeT = s; }
  async talk(lines: [LookName, string][], o: { shot?: boolean; side?: number; dist?: number; keep?: boolean } = {}) {
    const was = this.canMove; this.canMove = false; if (this.player) this.player.speed = 0;
    ui.film(true); let side = o.side ?? 0.5;
    for (const [who, text] of lines) {
      const f = this.cast[who]!;
      for (const g of Object.values(this.cast)) if (g !== f && g.pos.distanceTo(f.pos) < 7 && g.root.parent === this.scene) g.lookAt = this.headOf(f);
      f.lookAt = null;
      if (o.shot !== false) this.frame(f, side, o.dist, 0.25, true);
      side = -side; f.talking = true;
      await ui.say(NAMES[who]!, text); f.talking = false;
    }
    for (const g of Object.values(this.cast)) g.lookAt = null;
    if (!o.keep) { ui.film(false); this.release(); }
    this.canMove = was; this.ctx.input.flush();
  }
  bark(who: LookName, text: string, ms?: number) { ui.bark(NAMES[who]!, text, ms); }
  /** Holds a verse on screen until the player moves on. Early presses are ignored, so a stray tap can't skip it. */
  async verse(text: string, ref: string) {
    ui.film(true); const e = ui.verse(text, ref); await this.wait(2.5);
    e.classList.add('ready'); this.ctx.input.flush(); let tapped = false;
    const tap = (ev: PointerEvent) => { if (!(ev.target as HTMLElement).closest?.('button,#screen')) tapped = true; };
    addEventListener('pointerdown', tap);
    try { await this.until(() => this.dead || tapped || this.ctx.input.action()); } finally { removeEventListener('pointerdown', tap); }
    e.remove(); this.ctx.input.flush();
  }
  /** Press quickly to fill a bar. */
  async mash(label: string, onStep: (k: number) => void) {
    const s = ui.skill(label, 'mash'); let k = 0; this.ctx.input.flush();
    await this.until(() => { this.btn = 'Push'; if (this.ctx.input.action()) { k += 0.105; audio.sfx('thud'); this.shake(0.08); } k = Math.max(0, k - this.dt * 0.16); onStep(clamp(k)); s.fill.style.width = `${clamp(k) * 100}%`; return k >= 1; });
    s.el.remove();
  }
  /** Press while the pin is inside the bright zone. */
  async timing(label: string, hits: number, onHit: (n: number) => void) {
    const s = ui.skill(label, 'timing'); let n = 0, z = 0.55, ph = 0; const w = 0.24; this.ctx.input.flush();
    await this.until(() => {
      this.btn = 'Pull'; ph += this.dt * (1.5 + n * 0.25); const p = 0.5 - 0.5 * Math.cos(ph); s.pin.style.left = `${p * 100}%`; s.zone.style.left = `${z * 100}%`; s.zone.style.width = `${w * 100}%`;
      if (this.ctx.input.action()) { if (p > z - 0.02 && p < z + w + 0.02) { n++; onHit(n); z = 0.08 + this.r() * 0.62; } else audio.sfx('soft'); }
      return n >= hits;
    });
    s.el.remove();
  }

  /* ---- per frame ---- */
  collide(p: THREE.Vector3, rad = 0.38) {
    for (const c of this.colliders) {
      if ('r' in c) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + rad; if (d < m && d > 1e-4) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } } else {
        const co = Math.cos(c.rot), si = Math.sin(c.rot), dx = p.x - c.x, dz = p.z - c.z; let lx = dx * co - dz * si, lz = dx * si + dz * co;
        const ox = c.hw + rad - Math.abs(lx), oz = c.hd + rad - Math.abs(lz);
        if (ox > 0 && oz > 0) { if (ox < oz) lx = Math.sign(lx) * (c.hw + rad); else lz = Math.sign(lz) * (c.hd + rad); p.x = c.x + lx * co + lz * si; p.z = c.z - lx * si + lz * co; }
      }
    }
    this.bound(p);
  }
  private walk(dt: number) {
    const i = this.ctx.input, p = this.player, yaw = this.view.yaw + i.orbit;
    const on = this.canMove && this.playing, ix = on ? i.x : 0, iy = on ? i.y : 0;
    const wx = ix * Math.cos(yaw) + iy * Math.sin(yaw), wz = -ix * Math.sin(yaw) + iy * Math.cos(yaw);
    this.vel.x = damp(this.vel.x, wx * this.moveSpeed, 9, dt); this.vel.y = damp(this.vel.y, wz * this.moveSpeed, 9, dt);
    const sp = this.vel.length();
    if (!this.canMove && sp < 0.05) return;
    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x += this.vel.x * dt; p.pos.z += this.vel.y * dt; this.collide(p.pos);
    p.pos.y = damp(p.pos.y, this.ground(p.pos.x, p.pos.z), 16, dt);
    p.speed = Math.min(sp, Math.hypot(p.pos.x - ox, p.pos.z - oz) / Math.max(dt, 1e-3) + 0.3 * +(sp > 0.4)); if (sp < 0.15) p.speed = 0;
    if (Math.hypot(wx, wz) > 0.1) p.heading = Math.atan2(this.vel.x, this.vel.y);
  }
  /** Moves someone toward a point. Returns true on arrival. */
  step(f: { pos: THREE.Vector3; speed: number; heading: number }, x: number, z: number, speed: number, stop = 0.25) {
    const dx = x - f.pos.x, dz = z - f.pos.z, d = Math.hypot(dx, dz);
    if (d < stop) { f.speed = damp(f.speed, 0, 10, this.dt); if (f.speed < 0.1) f.speed = 0; return true; }
    f.speed = damp(f.speed, Math.min(speed, d * 2.5 + 0.4), 6, this.dt); f.heading = Math.atan2(dx, dz);
    const m = Math.min(d, f.speed * this.dt); f.pos.x += (dx / d) * m; f.pos.z += (dz / d) * m; f.pos.y = this.ground(f.pos.x, f.pos.z); return false;
  }
  async walkTo(f: Figure | Animal, x: number, z: number, speed = 2.4, face?: number) { await this.until(() => this.step(f, x, z, speed)); f.speed = 0; if (face !== undefined) f.heading = face; }

  focus() { return this.player ? this.player.pos : this.cl; }
  private camera(dt: number) {
    const c = this.ctx.engine.camera, v = this.view, f = this.focus(); let pos: THREE.Vector3, look: THREE.Vector3, fov = v.fov, rate = 5;
    if (this.shot) ({ pos, look, fov, rate } = this.shot);
    else {
      const yaw = v.yaw + this.ctx.input.orbit, tall = c.aspect < 0.8 ? 1.35 : 1;
      look = f.clone().add(new THREE.Vector3(this.vel.x * 0.22, v.lift, this.vel.y * 0.22 - v.ahead));
      pos = look.clone().add(new THREE.Vector3(Math.sin(yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(yaw) * Math.cos(v.pitch)).multiplyScalar(v.dist * tall));
      pos.y = Math.max(pos.y, this.ground(pos.x, pos.z) + 1.2);
    }
    if (this.cut) { this.cp.copy(pos); this.cl.copy(look); c.fov = fov; this.cut = false; }
    const k = 1 - Math.exp(-rate * dt); this.cp.lerp(pos, k); this.cl.lerp(look, k); c.fov = damp(c.fov, fov, 3, dt); c.updateProjectionMatrix();
    c.position.copy(this.cp);
    this.shakeT = Math.max(0, this.shakeT - dt); if (this.shakeT) { c.position.x += Math.sin(this.t * 61) * this.shakeT * 0.3; c.position.y += Math.sin(this.t * 73) * this.shakeT * 0.3; }
    c.lookAt(this.cl);
  }
  private ndc(p: THREE.Vector3) { const q = p.clone().project(this.ctx.engine.camera); return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (0.5 - q.y * 0.5) * innerHeight, front: q.z < 1, nx: q.x, ny: q.y }; }
  private hints() {
    const p = this.player?.pos; this.near = null;
    if (p && this.canMove && this.playing) {
      let best = 1e9;
      for (const i of this.interacts) { const q = i.pos(), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < i.r && d < best) { best = d; this.near = i; } }
      for (const k of [...this.pickups]) { const o = k.obj.position; if (Math.hypot(o.x - p.x, o.z - p.z) < k.r) { this.pickups.splice(this.pickups.indexOf(k), 1); k.obj.removeFromParent(); k.fn(); } }
    }
    ui.button(this.near ? this.near.label.split(' ')[0] : this.btn);
    if (this.near) { const q = this.near.pos().clone(); q.y += this.near.lift; const s = this.ndc(q); ui.prompt(this.near.label, s.x, s.y); if (this.ctx.input.action()) { const n = this.near; ui.prompt(null); audio.sfx('pick'); n.fn(); } } else ui.prompt(null);
    const tg = this.target?.(); this.marker.group.visible = !!tg && this.canMove;
    if (tg && this.canMove) {
      this.marker.group.position.copy(tg).setY(this.ground(tg.x, tg.z)); const s = 1 + Math.sin(this.t * 3) * 0.08; this.marker.ring.scale.set(s, 1, s);
      const q = this.ndc(tg), off = !q.front || Math.abs(q.nx) > 0.94 || Math.abs(q.ny) > 0.9;
      if (off) { let dx = q.nx, dy = q.ny; if (!q.front) { dx = -dx; dy = -Math.abs(dy) - 0.5; } const m = Math.max(Math.abs(dx) / 0.88, Math.abs(dy) / 0.8, 1e-3); dx /= m; dy /= m; ui.arrow({ x: (dx * 0.5 + 0.5) * innerWidth, y: (0.5 - dy * 0.5) * innerHeight, a: Math.atan2(dx * innerWidth, dy * innerHeight) }); } else ui.arrow(null);
    } else ui.arrow(null);
  }
  update(dt: number) {
    this.dt = dt; this.t += dt; this.btn = null;
    if (ui.talking && this.ctx.input.action()) ui.next();
    if (this.player) this.walk(dt);
    this.tick(dt);
    for (const w of [...this.waits]) if (this.waits.includes(w) && w.ok()) { this.waits.splice(this.waits.indexOf(w), 1); w.res(); }
    for (const p of this.pickups) if (p.spin) { p.obj.position.y = p.y + Math.sin(this.t * 2.2 + p.obj.position.x) * 0.08; p.obj.rotation.y += dt * 1.1; }
    for (const a of this.actors) a.update(dt);
    this.camera(dt); this.hints(); this.sparks.update(dt);
    const f = this.focus(); this.motes.forEach((m) => m.center(this.ctx.engine.camera.position.clone().lerp(f, 0.8)));
    this.sky.update(this.ctx.engine.camera.position, f);
  }
  dispose() {
    this.dead = true; this.waits = [];
    this.scene.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && !g.userData.shared) g.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    this.sky.sun.shadow.map?.dispose();
  }
}
let halo: THREE.Texture | undefined;
export function haloTex() {
  if (halo) return halo;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (halo = new THREE.CanvasTexture(c));
}
/** Follows a leader along the path they actually walked. */
export class Trail {
  private pts: THREE.Vector3[] = [];
  constructor(private lead: { pos: THREE.Vector3 }, private f: Animal | Figure, private gap: number) {}
  update(l: Level, dt: number) {
    const last = this.pts[this.pts.length - 1];
    if (!last || last.distanceTo(this.lead.pos) > 0.25) this.pts.push(this.lead.pos.clone());
    let len = 0, i = this.pts.length - 1; for (; i > 0 && len < this.gap; i--) len += this.pts[i].distanceTo(this.pts[i - 1]);
    const g = this.pts[i], d = Math.hypot(g.x - this.f.pos.x, g.z - this.f.pos.z);
    if (d > 0.3 && len >= this.gap) { this.f.speed = damp(this.f.speed, Math.min(5.5, d * 3), 6, dt); const a = Math.atan2(g.x - this.f.pos.x, g.z - this.f.pos.z); this.f.heading = dampAngle(this.f.heading, a, 6, dt); this.f.pos.x += Math.sin(a) * Math.min(d, this.f.speed * dt); this.f.pos.z += Math.cos(a) * Math.min(d, this.f.speed * dt); } else { this.f.speed = damp(this.f.speed, 0, 8, dt); if (this.f.speed < 0.08) this.f.speed = 0; }
    this.f.pos.y = l.ground(this.f.pos.x, this.f.pos.z); if (this.pts.length > 400) this.pts.splice(0, 200);
  }
}
export { ui, audio, clamp, lerp };
