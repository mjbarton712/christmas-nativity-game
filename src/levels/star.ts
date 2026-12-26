import * as THREE from 'three';
import { Level, audio, ui, clamp, haloTex } from './level';
import { MOODS } from '../world/sky';
import { MAT, glow } from '../world/materials';
import { Kit, bush, house, palmGeo, palmMat, rockGeo, terrain, tuftGeo } from '../world/kit';
import { Motes } from '../world/fx';
import { damp, dampAngle, fbm, lerp, smooth } from '../core/math';
import { Figure, gift, type Gift, type LookName } from '../actors/figure';
import { Animal } from '../actors/animals';

const GOAL = -980, HOME = GOAL - 34;
type P2 = [number, number];
/** Star patterns: points are in percent of the chart, edges join them. */
const CHARTS: { name: string; note: string; pts: P2[]; edges: P2[]; extra: P2[] }[] = [
  { name: 'The Lion', note: 'the sign of kings', pts: [[28, 62], [30, 47], [37, 39], [35, 27], [27, 20], [20, 25], [68, 44], [84, 60], [66, 61]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 6], [8, 0]], extra: [[50, 22], [52, 74], [14, 46], [78, 26], [90, 38], [46, 53]] },
  { name: 'The Hunter', note: 'the guardian of the winter sky', pts: [[36, 22], [62, 26], [45, 47], [50, 45], [55, 43], [40, 74], [65, 70], [49, 11]], edges: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]], extra: [[22, 40], [78, 50], [26, 66], [82, 18], [73, 82], [18, 16]] },
];
interface Dust { x: number; z: number; y: number; s: THREE.Sprite; got: boolean }
interface Rock { x: number; z: number; r: number; hit: boolean }
/** Chapter 4. Join up the constellations, then race three camels over the dunes. */
export class StarRide extends Level {
  id = 'star' as const;
  private riders: { a: Animal; f: Figure; n: LookName }[] = []; private riding = false; private v0 = 0; private vx = 0; private y = 0; private vy = 0; private px = 0; private pz = 0; private roll = 0;
  private dust: Dust[] = []; private rocks: Rock[] = []; private gifts: { g: THREE.Group; k: Gift; x: number; z: number; got: boolean }[] = []; private got = 0; private chain = 0; private chainT = 0; private sand!: Motes; private hist: [number, number, number][] = []; private home = house(4.8, 3, 4.2, { seed: 5, dome: true, color: 0xe0c398 }); private jumps = 0;
  private f = new THREE.Vector3(); private camels = [0xa83a4c, 0x2f8d7d, 0x6a50b0];
  ground(x: number, z: number) {
    const flat = smooth(GOAL + 40, GOAL - 10, z) * smooth(30, 12, Math.abs(x)), lane = smooth(13, 34, Math.abs(x));
    const ridge = 1 - Math.abs(Math.sin(z * 0.021 + x * 0.03 + fbm(x * 0.01, z * 0.01) * 2)); return (ridge * 2.8 + fbm(x * 0.025, z * 0.018) * 2.4 + lane * (4 + fbm(x * 0.03, z * 0.03) * 7)) * (1 - flat);
  }
  async build(step: () => Promise<void>) {
    this.start(MOODS.desert); this.sky.setStar(new THREE.Vector3(0, 0.3, -1), 96); this.sky.starPower = 0;
    const C = (h: number) => new THREE.Color(h), lo = C(0xb98864), hi = C(0xe6bd8c), far = C(0xa87a64);
    for (let i = 0; i < 9; i++) { const cz = 30 - 62 - i * 124; this.scene.add(terrain(150, 126, 0, cz, 1.7, (x, z) => this.ground(x, z), (x, z, s, c) => { c.copy(lo).lerp(hi, smooth(-1, 6, this.ground(x, z)) * (1 - s * 2)).lerp(far, smooth(20, 60, Math.abs(x)) * 0.6); }, MAT.dune)); if (i % 2) await step(); }
    const r = this.r, spot = (d0: number, d1: number, s0: number, s1: number) => () => { const z = 20 - r() * 1000, x = (r() > 0.5 ? 1 : -1) * (d0 + r() * (d1 - d0)); return { x, z, y: this.ground(x, z) - 0.1, s: s0 + r() * (s1 - s0), r: r() * 6.28 }; };
    this.scatter(palmGeo(), palmMat, this.spots(60, spot(13, 32, 0.9, 1.6))); this.scatter(rockGeo(2), MAT.prop, this.spots(90, spot(14, 44, 0.8, 3.6))); this.scatter(bush(), MAT.leaf, this.spots(110, spot(8, 34, 0.5, 1.3))); this.scatter(tuftGeo(0x7a6d45, 0xcdbb80), MAT.grass, this.spots(this.ctx.engine.low ? 700 : 2400, spot(3, 30, 0.8, 1.9)), false);
    // The run: arcs of stardust, stones to leap, and three gifts.
    let x = 0; const rk = [];
    for (let z = -46; z > GOAL + 40; z -= 25) {
      const nx = clamp(x + (r() - 0.5) * 15, -9, 9), hop = r() > 0.5;
      for (let i = 0; i < 6; i++) { const t = i / 5, sx = lerp(x, nx, t), sz = z - t * 15, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(0xffe09a).multiplyScalar(2.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(0.95); const y = 1.1 + (hop ? Math.sin(t * Math.PI) * 1.5 : 0); s.position.set(sx, this.ground(sx, sz) + y, sz); this.scene.add(s); this.dust.push({ x: sx, z: sz, y, s, got: false }); }
      if (z < -80) { const rr = hop ? 0.95 : 0.8 + r() * 0.5, rx = hop ? (x + nx) / 2 : clamp(nx + (r() > 0.5 ? 4.4 : -4.4) + (r() - 0.5) * 2, -11, 11), rz = hop ? z - 7.5 : z - 9; rk.push({ x: rx, z: rz, y: this.ground(rx, rz) - 0.1, s: rr * 1.5, r: r() * 6 }); this.rocks.push({ x: rx, z: rz, r: rr, hit: false }); }
      x = nx;
    }
    this.scatter(rockGeo(1), MAT.prop, rk);
    (['gold', 'frankincense', 'myrrh'] as Gift[]).forEach((k, i) => { const z = -245 - i * 235, gx = [4, -5, 3][i], g = new THREE.Group(), m = gift(k); m.scale.setScalar(3); g.add(m); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xffd28a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); h.scale.setScalar(5.4); h.position.y = 0.6; g.add(h); this.put(g, gx, z, 0, 1, 0.7); this.gifts.push({ g, k, x: gx, z, got: false }); });
    await step();
    this.put(this.home.group, 0, HOME, 0); for (const [hx, hz, s] of [[-9, -5, 3], [9.4, -4, 7], [-16, -11, 9], [16, -12, 11], [3, -14, 13]]) this.put(house(4, 2.8, 3.6, { seed: s, dome: s % 2 === 1 && s > 5, upper: s === 3 }).group, hx, HOME + hz, -hx * 0.03);
    for (const [i, n] of (['caspar', 'melchior', 'balthazar'] as const).entries()) { const a = this.beast(new Animal('camel', { blanket: this.camels[i] }), [2.9, 0, -3][i], [1.5, 0, 2.2][i], Math.PI); a.root.scale.setScalar(0.95); const f = new Figure(n); f.root.position.set(0, -0.32, -0.04); a.seat.add(f.root); this.actors.push(f); this.cast[n] = f; f.pose = 'hold'; this.riders.push({ a, f, n }); await step(); }
    this.riders.forEach(({ a }, i) => (a.onStep = () => { if (!this.riding || a.air > 0) return; if (i === 1) audio.sfx('hoof'); this.sparks.emit(a.pos.clone().setY(a.pos.y + 0.12), 4, 0x6b5238, { speed: 1.5, up: 0.7, life: 0.45, size: 2.4 }); }));
    this.sand = this.addMotes(new Motes(this.ctx.engine.low ? 350 : 900, new THREE.Vector3(34, 14, 40), 0xffd0a0, 3.4, new THREE.Vector3(-13, 0.6, 9), { opacity: 0 }));
    this.placeScrolls2(); this.focusAt(0, 0); audio.wind(0.05);
  }
  /** Scrolls on this ride float over the track. */
  private placeScrolls2() { this.placeScrolls([[-7.5, -170], [8.5, -430], [-6.5, -690]]); }
  private focusAt(x: number, z: number) { this.px = x; this.pz = z; this.f.set(x, this.ground(x, z), z); }
  focus() { return this.f; }
  tick(dt: number) {
    if (!this.riding) return; const inp = this.ctx.input, storm = smooth(-395, -470, this.pz) * smooth(-660, -590, this.pz);
    this.sky.blend(MOODS.desert, MOODS.storm, storm); this.sky.starPower = 1.15 - storm * 0.15; this.sand.mat.uniforms.a.value = storm * 0.8; audio.wind(0.05 + storm * 0.3);
    const top = 17.5 + smooth(-200, -800, this.pz) * 3.5; this.v0 = damp(this.v0, top, 0.9, dt);
    this.vx = damp(this.vx, inp.x * 10.5 - storm * 1.3, 5, dt); this.px = clamp(this.px + this.vx * dt, -11.5, 11.5); this.pz -= this.v0 * dt;
    const g = this.ground(this.px, this.pz); if (this.y <= 0) { this.btn = 'Jump'; if (inp.action()) { this.vy = 8.6; this.y = 0.01; audio.sfx('jump'); this.jumps++; } } if (this.y > 0) { this.vy -= 19 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; audio.sfx('thud'); this.sparks.emit(new THREE.Vector3(this.px, g + 0.2, this.pz), 14, 0xd8b080, { speed: 2, life: 0.5 }); } }
    this.f.set(this.px, damp(this.f.y, g + this.y * 0.35, 9, dt), this.pz); this.hist.push([this.px, this.pz, this.y]); if (this.hist.length > 90) this.hist.shift();
    const lead = this.riders[1].a; lead.pos.set(this.px, g + this.y, this.pz); lead.speed = this.v0 * 0.55; lead.air = this.y; lead.heading = Math.PI - this.vx * 0.045; this.roll = damp(this.roll, -this.vx * 0.02, 6, dt); lead.root.rotation.z = this.roll; lead.root.rotation.x = (this.ground(this.px, this.pz + 1.2) - this.ground(this.px, this.pz - 1.2)) * 0.18;
    for (const [i, side] of [[0, 3.5], [2, -3.5]] as const) { const h = this.hist[Math.max(0, this.hist.length - (i ? 16 : 11))] ?? [this.px, this.pz, 0], a = this.riders[i].a, x = damp(a.pos.x, h[0] + side, 5, dt), z = this.pz + (i ? 3.6 : 2.5); a.pos.set(x, this.ground(x, z) + h[2], z); a.speed = this.v0 * 0.55; a.air = h[2]; a.heading = dampAngle(a.heading, Math.PI, 6, dt); }
    this.chainT -= dt; if (this.chainT < 0) this.chain = 0; const cy = g + this.y;
    for (const d of this.dust) { if (d.got || d.z > this.pz + 4 || d.z < this.pz - 90) { d.s.visible = !d.got && d.z < this.pz + 4 && d.z > this.pz - 130; continue; } d.s.visible = true; if (Math.abs(d.z - this.pz) < 1.5 && Math.abs(d.x - this.px) < 1.65 && Math.abs(d.s.position.y - cy - 1.2) < 1.9) { d.got = true; d.s.visible = false; this.got++; this.chain++; this.chainT = 1.4; audio.note(['E5', 'G5', 'A5', 'B5', 'D5', 'E5', 'G5', 'A5'][this.chain % 8], 0.13, 0.8); this.sparks.emit(d.s.position, 8, 0xffe09a, { speed: 2, life: 0.6 }); } }
    for (const q of this.rocks) if (!q.hit && Math.abs(q.z - this.pz) < q.r + 0.75 && Math.abs(q.x - this.px) < q.r + 0.55 && this.y < 0.75) { q.hit = true; this.v0 = 7; const lost = Math.min(5, this.got); this.got -= lost; audio.sfx('thud'); this.shake(0.5); this.sparks.emit(new THREE.Vector3(this.px, cy + 1.6, this.pz - 1), 10 + lost * 5, 0xffd08a, { speed: 4.5, up: 3 }); }
    for (const q of this.gifts) { q.g.rotation.y += dt * 0.9; if (!q.got) { if (this.pz < q.z + 46 && this.pz > q.z) q.g.position.x = damp(q.g.position.x, clamp(this.px, -8, 8), 0.5, dt); if (Math.abs(q.z - this.pz) < 1.9) { q.got = true; q.g.removeFromParent(); audio.sfx('win'); this.sparks.emit(new THREE.Vector3(this.px, cy + 2, this.pz), 70, 0xffd68a, { speed: 5, life: 1.3, size: 3 }); this.bark(({ gold: 'melchior', frankincense: 'caspar', myrrh: 'balthazar' } as const)[q.k], { gold: 'Gold, a gift for a king.', frankincense: 'Frankincense, for worship. This child is more than a king.', myrrh: 'Myrrh. A strange gift for a child. One day he will understand it.' }[q.k], 4800); } } }
    ui.goal('Follow the star', { list: [['Gifts', this.gifts.filter((q) => q.got).length, 3], ['Stardust', this.got, this.dust.length]], bar: clamp(this.pz / GOAL), calm: true });
  }
  update(dt: number) {
    // The base class handles walking; here a stand-in player lets scrolls be picked up from the saddle.
    super.update(dt); if (this.riding) for (const k of [...this.pickups]) { const o = k.obj.position; if (Math.abs(o.z - this.pz) < 1.8 && Math.abs(o.x - this.px) < 2.1) { this.pickups.splice(this.pickups.indexOf(k), 1); k.obj.removeFromParent(); this.riding = false; k.fn(); void this.until(() => this.playing).then(() => { this.riding = true; }); } }
  }
  private chart(c: (typeof CHARTS)[number]) {
    return new Promise<void>((res) => {
      const all = [...c.pts, ...c.extra], done = new Set<number>(), el = document.createElement('div'); el.className = 'sky'; ui.screen.append(el); let from = -1, drag: P2 | null = null; const wide = () => innerWidth / innerHeight;
      const at = ([x, y]: P2): P2 => { const w = Math.min(innerWidth, innerHeight * 1.25), h = Math.min(innerHeight * 0.8, w * 0.8); return [innerWidth / 2 + ((x - 50) / 100) * w, innerHeight * (wide() < 1 ? 0.4 : 0.42) + ((y - 46) / 100) * h]; };
      ui.endBrief();
      el.innerHTML = `<svg></svg><div class="hint"><h2>${c.name}</h2><p>Draw a line between stars to trace ${c.note}.</p><button class="btn quiet" type="button">Join the next pair</button></div>`; const svg = el.querySelector('svg')!;
      const draw = () => { svg.innerHTML = c.edges.map(([a, b], i) => { const p = at(all[a]), q = at(all[b]); return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${done.has(i) ? '#ffe2a0' : '#f8edd3'}" stroke-width="${done.has(i) ? 3 : 1.5}" ${done.has(i) ? '' : 'stroke-dasharray="2 9" opacity=".5"'} stroke-linecap="round"/>`; }).join('') + (from >= 0 && drag ? `<line x1="${at(all[from])[0]}" y1="${at(all[from])[1]}" x2="${drag[0]}" y2="${drag[1]}" stroke="#ffe2a0" stroke-width="3" opacity=".7"/>` : '') + all.map((s, i) => { const p = at(s), main = i < c.pts.length; return `<circle cx="${p[0]}" cy="${p[1]}" r="${main ? 20 : 11}" fill="#ffe6b0" opacity="${i === from ? 0.42 : main ? 0.16 : 0.07}"/><circle cx="${p[0]}" cy="${p[1]}" r="${main ? 6 : 3}" fill="#fffaf0"/>`; }).join(''); };
      const link = (a: number, b: number) => { const i = c.edges.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a)); if (i < 0 || done.has(i)) { if (i < 0) audio.sfx('soft'); return i >= 0; } done.add(i); audio.note(['E4', 'G4', 'A4', 'B4', 'D5', 'E5', 'G5', 'A5', 'B5', 'E5'][done.size - 1] ?? 'E5', 0.28); if (done.size === c.edges.length) { audio.sfx('win'); el.querySelector('.hint')!.innerHTML = `<h2>${c.name}</h2>`; svg.style.pointerEvents = 'none'; setTimeout(() => { el.remove(); res(); }, 1500); } return true; };
      const hit = (x: number, y: number) => { let b = -1, m = 34; all.forEach((s, i) => { const p = at(s), d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; b = i; } }); return b; };
      let moved = false; el.onpointerdown = (e) => { if ((e.target as HTMLElement).closest('button')) return; const h = hit(e.clientX, e.clientY); moved = false; if (h >= 0) { if (from >= 0 && from !== h) { link(from, h); } from = h; drag = [e.clientX, e.clientY]; audio.sfx('dust'); } else from = -1; draw(); };
      el.onpointermove = (e) => { if (from < 0 || !drag) return; if (Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 5) moved = true; drag = [e.clientX, e.clientY]; const h = hit(e.clientX, e.clientY); if (e.buttons && h >= 0 && h !== from && link(from, h)) from = h; draw(); };
      el.onpointerup = () => { if (moved) from = -1; drag = null; draw(); };
      el.querySelector('button')!.onclick = () => { const i = c.edges.findIndex((_, k) => !done.has(k)); if (i >= 0) link(...c.edges[i]); draw(); };
      const rs = () => draw(); addEventListener('resize', rs); draw();
    });
  }
  async run() {
    const L = this.riders[1].a.pos, gy = this.ground(0, 0);
    this.look(new THREE.Vector3(-6.4, gy + 2.6, -9.5), new THREE.Vector3(0, gy + 2, 0), 42, 1.2); this.snapCamera(); ui.brief('Follow the Star', 'Far to the east, three scholars study the sky'); await this.wait(4.4);
    await this.talk([['melchior', 'For forty years I have mapped these stars. Not one of them has ever surprised me.'], ['balthazar', 'Then look again tonight, old friend. Trace the ones you know, and see what is left over.']], { side: 0.45, dist: 3.8, keep: true });
    this.look(new THREE.Vector3(0, gy + 3.5, 6), new THREE.Vector3(0, gy + 26, -30), 50, 1.3); await this.wait(1.8); ui.film(false); for (const c of CHARTS) await this.chart(c); this.ctx.input.flush();
    audio.sfx('glow'); this.look(new THREE.Vector3(0, gy + 3.5, 6), new THREE.Vector3(0, gy + 15, -40), 46, 1.2); await this.tween(3.2, (k) => (this.sky.starPower = k * 1.25)); ui.film(true);
    await this.talk([['caspar', 'That one. That one is new.'], ['melchior', 'It hangs over Judea. A star like that means one thing: a king is born.'], ['caspar', 'Judea is a journey of many months, even by camel.'], ['balthazar', 'Then what are we standing here for? Pack the gifts. Ride!']], { side: 0.45, dist: 3.8 });
    this.view = { yaw: 0, pitch: 0.27, dist: 11.5, lift: 2.5, fov: 48, ahead: 5 }; this.riding = true; this.v0 = 3; void this.tween(3, (k) => this.sky.setStar(new THREE.Vector3(0, 0.3 - k * 0.185, -1), 96 - k * 14)); for (const q of this.riders) q.f.pose = 'hold';
    ui.bark('', document.body.classList.contains('touch') ? 'Drag left and right to steer. Tap the button to leap.' : 'Steer with A and D or the arrow keys. Press Space to leap over stones.', 6000);
    await this.until(() => this.pz < -400); this.bark('caspar', 'Sandstorm! Keep your eyes on the star!'); await this.until(() => this.pz < -610); this.bark('melchior', 'All these months, and it never went out. Not once.');
    await this.until(() => this.pz < -800); this.bark('balthazar', 'King Herod asked us to report back. I didn’t like his smile.'); await this.until(() => this.pz < GOAL);
    this.riding = false; ui.goal(null); audio.wind(0.03); void L; await this.outside(ui.fade(true)); this.sky.blend(MOODS.desert, MOODS.village, 0.6); this.sky.starPower = 1.3; this.sand.mat.uniforms.a.value = 0;
    // Matthew's gospel places this visit in a house, with a "young child" and not a newborn.
    const spots = [[2.5, 4.3], [0, 4.9], [-2.5, 4.3]]; for (const [i, q] of this.riders.entries()) { q.f.root.removeFromParent(); this.scene.add(q.f.root); const [x, z] = spots[i]; q.f.snap(x, this.ground(x, HOME + z), HOME + z, Math.PI + x * 0.16); q.f.pose = 'hold'; const m = gift((['frankincense', 'gold', 'myrrh'] as Gift[])[i]); m.position.set(0, 0.62, 0.4); q.f.body.add(m); q.a.air = 0; q.a.speed = 0; q.a.root.rotation.set(0, 0, 0); q.a.snap(x * 2.3 + (i === 1 ? 6.2 : 0), 0, HOME + 8.4, Math.PI + (i - 1) * 0.3); }
    this.person('mary', 0.25, HOME + 2.9, 0); const child = this.person('child', -0.3, HOME + 3.5, 0.05); child.pose = 'open'; const jo = this.person('joseph', 1.2, HOME + 2.75, -0.1); jo.pose = 'idle'; if (jo.staff) jo.staff.visible = false;
    const lp = new THREE.PointLight(0xffb878, 17, 13, 1.5); lp.position.set(0, 2.6, HOME + 3.6); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow(0xffb45a, 5)); orb.position.set(-0.95, 2.05, HOME + 2.3); this.scene.add(lp, orb);
    for (const p of [[-5.6, 1.4], [5.4, 1]] as P2[]) { const t = new THREE.Mesh(palmGeo(), palmMat); t.castShadow = true; this.put(t, p[0], HOME + p[1], p[0], 1.15); } const rug = new Kit().box([3.2, 0.04, 2], 0xa83a4c, [0, 0.03, 0], [0, 0, 0], 0.01).box([2.9, 0.045, 1.7], 0xe6cfa0, [0, 0.032, 0], [0, 0, 0], 0.01).box([2.6, 0.05, 1.4], 0x7a2747, [0, 0.034, 0], [0, 0, 0], 0.01).mesh(MAT.figure, false); this.put(rug, 0, HOME + 4.2);
    this.f.set(0, 0, HOME + 3); this.look(new THREE.Vector3(1.5, 4.6, HOME + 15), new THREE.Vector3(0, 3, HOME), 44, 9); this.snapCamera(); ui.film(true); await this.outside(ui.fade(false)); this.look(new THREE.Vector3(3.4, 2.4, HOME + 9.4), new THREE.Vector3(0, 1.2, HOME + 3), 38, 0.7); ui.brief('Many months later', 'Jesus is a young child now, and his family is living in a house'); await this.wait(4.2);
    for (const q of this.riders) { q.f.kneel = 1; q.f.lookAt = this.headOf(child); } audio.sfx('glow'); await this.wait(1.2); child.lookAt = this.headOf(this.cast.melchior!); this.frame(child, -0.42, 2.1, 0.25); await this.wait(2.6);
    await this.talk([['melchior', 'Many months and a whole desert, just to kneel in a doorway. I have never been so glad of a journey.'], ['mary', 'You came all this way for him?'], ['balthazar', 'We would have come twice as far.']], { side: 0.75, dist: 3.4, keep: true }); this.look(new THREE.Vector3(-4.6, 2.5, HOME + 8.4), new THREE.Vector3(0.1, 0.25, HOME + 3.6), 40, 1); child.lookAt = this.headOf(this.cast.melchior!);
    await this.verse('And when they were come into the house, they saw the young child with Mary his mother, and fell down, and worshipped him: and when they had opened their treasures, they presented unto him gifts; gold, and frankincense, and myrrh.', 'Matthew 2:11');
  }
}
