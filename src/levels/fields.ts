import * as THREE from 'three';
import { Level, audio, ui, clamp, haloTex } from './level';
import { MOODS } from '../world/sky';
import { MAT } from '../world/materials';
import { Kit, bush, campfire, cypress, oliveLeaves, oliveTrunk, rockGeo, scatter, skyline, terrain, tuftGeo } from '../world/kit';
import { Motes, shaft } from '../world/fx';
import { damp, fbm, rng, smooth } from '../core/math';
import { hostGeo, hostMat } from '../actors/figure';
import { Animal } from '../actors/animals';
import { save } from '../core/save';

interface Ewe { a: Animal; follow: number; home: boolean; tx: number; tz: number; wait: number }
const F = { x: -3, z: -5, r: 5.2 }, FIRE = { x: 6.5, z: 1.5 }, LOST = { x: 24, z: -25 };
/** Chapter 3. Lead the flock with a flute, carry home the lost lamb, then hear the angels. */
export class Fields extends Level {
  id = 'fields' as const;
  private flock: Ewe[] = []; private lamb!: Animal; private fire = campfire(); private herding = false; private heaven = 0;
  private host: THREE.InstancedMesh | null = null; private hostOn = 0; private angelY = 16; private beam = shaft(3, 6.5, 32, 0xffe6ac, 0); private fluteT = 0; private hostR = rng(5); private hostP: number[][] = [];
  ground(x: number, z: number) {
    const d = Math.min(Math.hypot(x - F.x, z - F.z), Math.hypot(x - FIRE.x, z - FIRE.z) + 2);
    return smooth(7, 26, d) * (fbm(x * 0.05 + 9, z * 0.05) * 5 + 1.6) + smooth(15, 3, Math.hypot(x - LOST.x, z - LOST.z)) * 3 + fbm(x * 0.3, z * 0.3) * 0.12;
  }
  /** Keeps walkers on the hill and outside the fold's wall, except at its gate. */
  bound(p: THREE.Vector3) { const d = Math.hypot(p.x, p.z + 4); if (d > 36) { p.x *= 36 / d; p.z = (p.z + 4) * (36 / d) - 4; } this.ring(p, 0.45); }
  private ring(p: THREE.Vector3, m: number) {
    const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz);
    if (Math.abs(a) < 0.36 || Math.abs(d - F.r) > m) return; const q = d < F.r ? F.r - m : F.r + m; p.x = F.x + (dx / d) * q; p.z = F.z + (dz / d) * q;
  }
  async build(step: () => Promise<void>) {
    this.start(MOODS.night); this.view.dist = 12; this.view.pitch = 0.52; this.sky.setStar(new THREE.Vector3(-0.3, 0.42, -1), 56); this.sky.starPower = 0.8;
    const C = (h: number) => new THREE.Color(h), g1 = C(0x5f7446), g2 = C(0x8c9155), dirt = C(0xa58660), stone = C(0x958678);
    this.scene.add(terrain(120, 110, 0, -8, 0.8, (x, z) => this.ground(x, z), (x, z, s, c) => {
      const d = Math.hypot(x - F.x, z - F.z), f = Math.hypot(x - FIRE.x, z - FIRE.z); c.copy(g1).lerp(g2, smooth(-0.3, 0.4, fbm(x * 0.12, z * 0.12)));
      c.lerp(dirt, Math.max(smooth(6, 4, d) * 0.7, smooth(3.4, 1.6, f), smooth(1.6, 0.4, Math.abs(x - F.x + Math.sin(z * 0.3))) * smooth(-1, 2, z) * smooth(18, 12, z) * 0.6)).lerp(stone, smooth(0.08, 0.22, s) * 0.8);
    }));
    await step();
    const r = this.r, clear = (x: number, z: number) => Math.hypot(x - F.x, z - F.z) > F.r + 0.7 && Math.hypot(x - FIRE.x, z - FIRE.z) > 2.6;
    const spot = (R0: number, R1: number, s0: number, s1: number) => () => { const t = r() * 6.28, d = R0 + Math.sqrt(r()) * (R1 - R0), x = Math.cos(t) * d, z = Math.sin(t) * d - 4; return clear(x, z) ? { x, z, y: this.ground(x, z) - 0.05, s: s0 + r() * (s1 - s0), r: r() * 6.28 } : null; };
    this.scatter(tuftGeo(0x44592f, 0xaab56a), MAT.grass, this.spots(this.ctx.engine.low ? 4500 : 17000, spot(0, 40, 0.7, 1.5)), false);
    const rk = this.spots(24, spot(9, 34, 0.4, 1.3)); rk.forEach((s) => this.solid(s.x, s.z, 0.5 * s.s)); this.scatter(rockGeo(1), MAT.prop, rk); this.scatter(rockGeo(2), MAT.prop, this.spots(50, spot(32, 46, 0.8, 2.8)));
    const ol = this.spots(15, spot(13, 40, 0.9, 1.5)); ol.forEach((s) => this.solid(s.x, s.z, 0.3)); this.scatter(oliveTrunk(), MAT.prop, ol); this.scatter(oliveLeaves(), MAT.leaf, ol);
    this.scatter(cypress(), MAT.leaf, this.spots(18, spot(30, 46, 0.9, 1.6))); this.scatter(bush(), MAT.leaf, this.spots(40, spot(9, 40, 0.6, 1.3)));
    this.put(skyline(26, 20, 5), -34, -66, 0.2, 1, 0);
    await step();
    const wall = new Kit();
    for (let y = 0; y < 3; y++) for (let i = 0; i < 46; i++) { const a = ((i + (y % 2) * 0.5) / 46) * Math.PI * 2, q = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(q) < 0.34) continue; const R = F.r + (r() - 0.5) * 0.1; wall.box([0.76 + r() * 0.12, 0.32, 0.5 + r() * 0.14], [0xa39282, 0xb3a08d, 0x91806f][Math.floor(r() * 3)], [Math.sin(a) * R, 0.12 + y * 0.29, Math.cos(a) * R], [(r() - 0.5) * 0.1, a, (r() - 0.5) * 0.08], 0.09); }
    for (const q of [-0.38, 0.38]) wall.cyl(0.09, 0.11, 1.7, 0x6b4a32, [Math.sin(q) * F.r, 0.7, Math.cos(q) * F.r]);
    this.put(wall.mesh(), F.x, F.z);
    this.put(this.fire.group, FIRE.x, FIRE.z); this.solid(FIRE.x, FIRE.z, 0.7);
    await step();
    const at = [[-15, 5], [-17, 3], [-13, -17], [-10.5, -18.5], [-12, -20], [14, -11], [16.5, -9.5], [15, -13.5]];
    for (const [i, [x, z]] of at.entries()) { const a = this.beast(new Animal('sheep', { scale: 0.92 + r() * 0.22 }), x, z, r() * 6); a.graze = 1; this.flock.push({ a, follow: 0, home: false, tx: x, tz: z, wait: r() * 4 }); if (i === 3) await step(); }
    this.lamb = this.beast(new Animal('lamb', { scale: 0.62 }), LOST.x, LOST.z, 2.4);
    await step();
    this.followPlayer(this.person('shepherd', 2.6, 6, Math.PI)); this.person('shepherd2', FIRE.x + 1.7, FIRE.z - 0.5, -1.3); this.solid(FIRE.x + 1.7, FIRE.z - 0.5, 0.3); await step(); this.person('shepherd3', FIRE.x - 0.4, FIRE.z - 1.8, 0.2); this.solid(FIRE.x - 0.4, FIRE.z - 1.8, 0.3);
    await step(); const an = this.person('angel', 0, -8, 0); an.root.visible = false; an.pose = 'open'; an.root.scale.setScalar(1.5);
    this.beam.mesh.position.set(0, 13, -8); this.scene.add(this.beam.mesh);
    const n = this.ctx.engine.low ? 26 : 64; this.host = scatter(hostGeo(), hostMat, Array.from({ length: n }, () => ({ x: 0, y: -100, z: 0, s: 1, r: 0, tint: 1 })), false); this.host.frustumCulled = false; this.host.visible = false; this.scene.add(this.host);
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 1.15 - Math.PI * 0.575, row = i % 4; this.hostP.push([Math.sin(t) * (13 + row * 5) + this.hostR() * 2, 7.5 + row * 3.6 + this.hostR() * 1.6, -11 - Math.cos(t) * (7 + row * 3.4), 1.25 + row * 0.12, this.hostR() * 6]); }
    this.placeScrolls([[-22, -20], [21, 12], [2, -30]]);
    this.addMotes(new Motes(110, new THREE.Vector3(32, 5, 30), 0xe6ff9a, 3, new THREE.Vector3(0.1, 0.04, 0.05), { blink: true })); audio.wind(0.025);
  }
  tick(dt: number) {
    this.fire.update(this.t); this.fluteT -= dt;
    if (this.herding && this.canMove && !this.near) { this.btn = 'Play flute'; if (this.ctx.input.action() && this.fluteT <= 0) this.flute(); }
    for (const e of this.flock) this.ewe(e, dt);
    const an = this.cast.angel!; if (an.root.visible) { an.pos.y = this.angelY + Math.sin(this.t * 1.1) * 0.18; }
    if (this.host?.visible) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); this.hostP.forEach(([x, y, z, s, p], i) => { const k = clamp(this.hostOn * 2.2 - (i % 4) * 0.35 - (Math.abs(x) / 40)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -x * 0.035); m.compose(new THREE.Vector3(x, y + (1 - k) * 16 + Math.sin(this.t * 1.2 + p) * 0.35, z), q, new THREE.Vector3(s * k, s * k, s * k)); this.host!.setMatrixAt(i, m); }); this.host.instanceMatrix.needsUpdate = true; }
    if (this.heaven > 0) { this.sky.blend(MOODS.night, MOODS.heaven, this.heaven); this.beam.mat.uniforms.a.value = 0.2 * this.heaven; }
  }
  private flute() {
    this.fluteT = 1; audio.sfx('flute'); const p = this.player.pos; this.sparks.emit(p.clone().setY(p.y + 1.5), 14, 0xffe08a, { up: 1.6, speed: 1.4, life: 1.3 }); let any = false;
    for (const e of this.flock) if (!e.home && e.a.pos.distanceTo(p) < 10.5) { e.follow = 16; e.a.graze = 0; any = true; this.sparks.emit(e.a.pos.clone().setY(e.a.pos.y + 1.1), 5, 0xffe08a); }
    if (any) setTimeout(() => !this.dead && audio.sfx('baa'), 500);
  }
  private ewe(e: Ewe, dt: number) {
    const a = e.a, p = this.player.pos; e.follow -= dt; e.wait -= dt;
    let sp = 0, tx = e.tx, tz = e.tz;
    const dF = Math.hypot(a.pos.x - F.x, a.pos.z - F.z);
    if (!e.home && this.herding && dF < F.r - 1) { e.home = true; e.follow = 0; audio.sfx('baa'); audio.sfx('win'); this.sparks.emit(a.pos.clone().setY(a.pos.y + 0.8), 24, 0xffd68a, { speed: 2 }); const t = this.r() * 6.28; e.tx = F.x + Math.cos(t) * 2.6 * this.r(); e.tz = F.z - 1 + Math.sin(t) * 2.4; e.wait = 9; }
    if (e.follow > 0) {
      const gate = Math.abs(p.x - F.x) < 3.4 && Math.hypot(p.x - F.x, p.z - F.z) < F.r + 3.4; // near the gate they file in by themselves
      if (gate) { const out = dF > F.r + 0.4 && Math.abs(Math.atan2(a.pos.x - F.x, a.pos.z - F.z)) > 0.25; tx = F.x; tz = out ? F.z + F.r + 1.5 : F.z; sp = 3.2; e.follow = Math.max(e.follow, 3); } else { tx = p.x; tz = p.z; sp = Math.hypot(tx - a.pos.x, tz - a.pos.z) > 2 ? 3.9 : 0; }
    } else if (e.wait < 0) { e.wait = 4 + this.r() * 5; const t = this.r() * 6.28, d = e.home ? 1 : 2.4; const cx = e.home ? F.x : a.pos.x, cz = e.home ? F.z - 0.8 : a.pos.z; e.tx = cx + Math.cos(t) * d * (e.home ? 2.4 * this.r() : 1); e.tz = cz + Math.sin(t) * d * (e.home ? 2.2 * this.r() : 1); }
    if (e.follow <= 0) sp = Math.hypot(tx - a.pos.x, tz - a.pos.z) > 0.35 ? 0.8 : 0;
    const dx = tx - a.pos.x, dz = tz - a.pos.z, d = Math.hypot(dx, dz) || 1; a.speed = damp(a.speed, sp, 5, dt); if (a.speed < 0.05) a.speed = 0; a.graze = a.speed < 0.2 && e.follow <= 0 ? 1 : 0;
    if (a.speed) { a.heading = Math.atan2(dx, dz); a.pos.x += (dx / d) * a.speed * dt; a.pos.z += (dz / d) * a.speed * dt; }
    for (const o of this.flock) if (o !== e) { const ox = a.pos.x - o.a.pos.x, oz = a.pos.z - o.a.pos.z, q = Math.hypot(ox, oz); if (q < 0.95 && q > 0.01) { a.pos.x += (ox / q) * (0.95 - q) * 0.3; a.pos.z += (oz / q) * (0.95 - q) * 0.3; } }
    this.ring(a.pos, 0.5); a.pos.y = this.ground(a.pos.x, a.pos.z);
  }
  async run() {
    const p = this.player, touch = document.body.classList.contains('touch');
    this.look(new THREE.Vector3(9, 6, 15), new THREE.Vector3(1, 0.8, -4), 42, 1); this.snapCamera(); ui.brief('Good News in the Fields', 'Just outside Bethlehem, the same night'); await this.wait(4.4);
    await this.talk([['shepherd2', 'It’s getting cold, young one. Bring the flock in. Sheep don’t like to be chased, so play your flute and lead them.'], ['shepherd', 'All of them? By myself?'], ['shepherd2', 'They know your song. Call them, and they’ll follow you home.']]);
    this.canMove = true; this.herding = true; this.moveSpeed = 4.6; ui.bark('', touch ? 'Tap the button to play your flute. Lead the sheep through the gate.' : 'Press Space near the sheep to play your flute, then lead them through the gate.', 7000);
    const homeN = () => this.flock.filter((e) => e.home).length, gate = this.v(F.x, F.z + F.r + 0.3);
    this.mark(() => { if (this.flock.some((e) => e.follow > 0)) return gate; let b = gate, m = 1e9; for (const e of this.flock) { const d = e.a.pos.distanceTo(p.pos); if (!e.home && d < m) { m = d; b = e.a.pos; } } return b; });
    let told = false; await this.until(() => { const n = homeN(); ui.goal('Bring the flock home', { list: [['Sheep in the fold', n, 8]] }); if (n === 4 && !told) { told = true; this.bark('shepherd3', 'Halfway there! They like your playing.'); } return n >= 8; });
    this.herding = false; this.mark(null); audio.sfx('win'); ui.goal('Bring the flock home', { list: [['Sheep in the fold', 8, 8], ['The littlest lamb', 0, 1]] }); await this.wait(1.2);
    this.bark('shepherd', 'Wait. Where is the littlest one?', 3500); await this.wait(1.4); audio.sfx('lamb'); await this.wait(1.6);
    const lp = this.lamb.pos; this.mark(() => lp); let bleat = 0; const cry = () => { if (this.dead || this.lamb.root.parent !== this.scene) return; if (this.t > bleat) { bleat = this.t + 4.5; audio.sfx('lamb'); } setTimeout(cry, 500); }; cry(); this.bark('shepherd3', 'I heard bleating, up on the high rocks.', 4500);
    await this.interact('Pick up the lamb', () => lp, 2, 1.1); this.actors.splice(this.actors.indexOf(this.lamb), 1); this.lamb.root.removeFromParent(); this.lamb.root.position.set(-0.36, 0.72, -0.09); this.lamb.root.rotation.set(0, Math.PI / 2, 0); p.body.add(this.lamb.root); this.lamb.graze = 0; audio.sfx('lamb'); audio.sfx('scroll'); this.sparks.emit(p.pos.clone().setY(p.pos.y + 1.4), 24, 0xffd68a);
    this.bark('shepherd', 'I’ve got you. You’re safe now.'); await this.reach(gate, 1.7);
    this.lamb.root.removeFromParent(); this.beast(this.lamb, F.x, F.z + 1.5, Math.PI); this.lamb.root.rotation.set(0, Math.PI, 0); audio.sfx('win'); ui.goal('Bring the flock home', { list: [['Sheep in the fold', 8, 8], ['The littlest lamb', 1, 1]] }); await this.wait(1); ui.goal('Warm up by the fire');
    const seat = this.v(FIRE.x - 1.6, FIRE.z + 0.9); await this.go('Sit by the fire', seat, 1.9); ui.goal(null); this.canMove = false; p.snap(seat.x, seat.y, seat.z, 2); p.kneel = 0.6;
    await this.talk([['shepherd2', 'Every one of them, even the smallest. That is what a shepherd does.'], ['shepherd', 'It’s so quiet tonight.'], ['shepherd3', 'Too quiet. Even the stars look like they’re waiting for something.']], { keep: true });
    // The sky opens.
    audio.play(undefined); this.look(new THREE.Vector3(2.5, 2.6, 9.5), new THREE.Vector3(0.6, 4.4, -8), 46, 1.1); await this.wait(1.6); audio.sfx('glow'); const an = this.cast.angel!; an.root.visible = true; an.face(p.pos);
    await this.tween(4.5, (k) => { this.heaven = k; this.angelY = this.ground(0, -8) + 15 - 12.6 * k; }); this.sparks.emit(an.pos.clone().setY(an.pos.y + 1.5), 90, 0xfff0c0, { speed: 6, life: 1.8, size: 3 }); this.shake(0.4);
    for (const n of ['shepherd2', 'shepherd3'] as const) { const f = this.cast[n]!; f.face(an.pos); f.kneel = 1; } p.face(an.pos); p.kneel = 1;
    const wide = () => this.look(new THREE.Vector3(1.4, this.angelY + 0.8, -0.4), new THREE.Vector3(0, this.angelY + 1.35, -8), 40, 1.3); wide();
    await this.talk([['angel', 'Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people.'], ['angel', 'For unto you is born this day in the city of David a Saviour, which is Christ the Lord.'], ['angel', 'And this shall be a sign unto you; Ye shall find the babe wrapped in swaddling clothes, lying in a manger.']], { shot: false, keep: true });
    this.look(new THREE.Vector3(1.5, 3.2, 15), new THREE.Vector3(0, 8.4, -12), 52, 1.2); this.host!.visible = true; void this.tween(4, (k) => (this.hostOn = k)); audio.play('gloria'); await this.wait(2.6);
    await this.verse('Glory to God in the highest, and on earth peace, good will toward men.', 'Luke 2:14');
    // Catch the falling notes, each one sounding the next note of the Gloria.
    audio.play(undefined); ui.film(false); this.release(); p.kneel = 0; for (const n of ['shepherd2', 'shepherd3'] as const) this.cast[n]!.pose = 'raise'; this.view.dist = 14; this.view.pitch = 0.56; this.canMove = true; this.moveSpeed = 5.8; p.pos.set(1, this.ground(1, 4), 4);
    ui.bark('', 'Catch the falling lights and sing along.', 5000); await this.wait(1.6); await this.sing();
    p.pose = 'raise'; this.canMove = false; audio.play('gloria'); this.look(new THREE.Vector3(3, 2.8, 13), new THREE.Vector3(0, 6.4, -10), 50, 1.4); ui.film(true); await this.wait(4.4);
    void this.tween(5, (k) => { this.hostOn = 1 - k; this.angelY += 0.09; this.heaven = 1 - k * 0.8; }); await this.wait(4.6); an.root.visible = false; for (const n of ['shepherd', 'shepherd2', 'shepherd3'] as const) this.cast[n]!.pose = n === 'shepherd3' ? 'idle' : 'staff';
    await this.talk([['shepherd3', 'Did you… did everyone just see that?'], ['shepherd2', 'Let us now go even unto Bethlehem, and see this thing which is come to pass.'], ['shepherd', 'Come on! Run!']]);
    this.canMove = false; const go = [['shepherd', -21], ['shepherd2', -19], ['shepherd3', -17]] as const; this.look(new THREE.Vector3(3, 3.4, 14), new THREE.Vector3(-9, 1.6, 4), 42, 1.4); for (const [n, x] of go) { this.cast[n]!.kneel = 0; void this.walkTo(this.cast[n]!, x, 6.5, n === 'shepherd' ? 5 : 4); } ui.film(true); await this.wait(3.6);
  }
  private async sing() {
    const M = 'A4 A4 A4 C5 C5 Bb4 A4 A4 G4 A4 C5 A4 G4 F4 C5 D5 C5 Bb4 A4 Bb4 A4 G4 F4 G4 A4 F4'.split(' '), R = rng(8), P = this.player.pos, gap = save.data.calm ? 1.35 : 1.12; let got = 0, x = 1, z = 1.5, live = 0;
    const show = () => ui.count(`${got} of ${M.length} notes`); show();
    for (const [i, n] of M.entries()) {
      const a = R() * 6.28, d = 2 + R() * 1.7; x += Math.cos(a) * d; z += Math.sin(a) * d; if (Math.hypot(x - 1, z - 3) > 5.4) { x = 1 + (x - 1) * 0.35; z = 3 + (z - 3) * 0.35; } if (Math.hypot(x - FIRE.x, z - FIRE.z) < 1.8) x -= 2.4;
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color([0xffd98a, 0xfff1c4, 0xffc0a0][i % 3]).multiplyScalar(2.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); o.scale.setScalar(1.5);
      const g = this.ground(x, z), ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a0).multiplyScalar(1.5), transparent: true, depthWrite: false })); ring.position.set(x, g + 0.08, z); this.scene.add(o, ring); const t0 = this.t; live++;
      const X = x, Z = z; void this.until(() => {
        const k = this.t - t0, y = Math.max(0.8, 8 - k * 4.4); o.position.set(X, g + y, Z); ring.scale.setScalar(1 + Math.max(0, 1.6 - k)); (ring.material as THREE.MeshBasicMaterial).opacity = clamp(k) * clamp(3.9 - k);
        o.material.opacity = clamp(3.9 - k); const hit = y < 2 && Math.hypot(P.x - X, P.z - Z) < 1.35;
        if (hit) { got++; show(); audio.sing(n); audio.note(n, 0.2); this.sparks.emit(new THREE.Vector3(X, g + 1, Z), 26, 0xffe6a8, { speed: 2.6 }); }
        if (hit || k > 3.9) { o.removeFromParent(); ring.removeFromParent(); live--; return true; } return false;
      });
      await this.wait(gap);
    }
    await this.until(() => !live); await this.wait(0.4); ui.count(null); audio.sfx('win'); ui.bark('', got > 22 ? 'You sang like one of the angels.' : got > 12 ? 'Beautiful. The hills are ringing.' : 'Even a quiet voice counts.', 3500);
  }
}
