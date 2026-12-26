import * as THREE from 'three';
import { Level, Trail, audio, ui, clamp } from './level';
import { MOODS } from '../world/sky';
import { MAT, glow } from '../world/materials';
import { Kit, bush, cart, cypress, hayBale, house, jar, lantern, manger, oliveLeaves, oliveTrunk, palmGeo, palmMat, rockGeo, skyline, stable, straw, terrain, tuftGeo, well, type House } from '../world/kit';
import { Motes, shaft } from '../world/fx';
import { fbm, smooth } from '../core/math';
import { baby } from '../actors/figure';
import { Animal } from '../actors/animals';

const ST = { x: 15, z: -3.5, r: -0.55 };
type Job = 'straw' | 'blanket' | 'water' | 'lamp' | 'ox';
/** Chapter 2. Knock on doors as Joseph, then get the stable ready as the innkeeper. */
export class Inn extends Level {
  id = 'inn' as const;
  private donkey!: Animal; private ox!: Animal; private lamps: ReturnType<typeof lantern>[] = []; private doors: House[] = []; private inn!: House;
  private stableLight = new THREE.PointLight(0xffb474, 0, 13, 1.5); private carried: THREE.Object3D | null = null; private job: Job | null = null;
  private left: Record<Job, [number, number]> = { straw: [0, 2], blanket: [0, 1], water: [0, 1], lamp: [0, 1], ox: [0, 1] };
  private oxTrail: Trail | null = null; private crib = manger(false); private working = false; private waiting: ReturnType<Level['solid']>[] = [];
  ground(x: number, z: number) { const d = Math.hypot(x - 2, z); return smooth(19, 40, d) * (fbm(x * 0.06, z * 0.06) * 4 + 2.4) * smooth(26, 10, z) + fbm(x * 0.25, z * 0.25) * 0.07; }
  bound(p: THREE.Vector3) { p.x = clamp(p.x, -15.5, 20); p.z = clamp(p.z, -12, 12.5); }
  /** A point given in the stable's own space. */
  private in(x: number, z: number, y = 0) { const c = Math.cos(ST.r), s = Math.sin(ST.r); return this.v(ST.x + x * c + z * s, ST.z - x * s + z * c, y); }
  async build(step: () => Promise<void>) {
    this.start(MOODS.village); this.view.dist = 11; this.view.pitch = 0.5; this.sky.setStar(new THREE.Vector3(0.4, 0.42, -1), 64); this.sky.starPower = 0.75;
    const C = (h: number) => new THREE.Color(h), a = C(0xb28d6a), b = C(0xd0ab80), g = C(0x75794f);
    this.scene.add(terrain(110, 90, 2, -8, 0.75, (x, z) => this.ground(x, z), (x, z, _s, c) => { const d = Math.hypot(x - 1, z - 0.5); c.copy(a).lerp(b, smooth(15, 6, d + fbm(x * 0.4, z * 0.4) * 4)).lerp(g, smooth(14, 26, d) * 0.7); }));
    const pave = new Kit(), r = this.r; // worn paving around the well
    for (let i = 0; i < 90; i++) { const t = r() * 6.28, d = 1.6 + Math.sqrt(r()) * 4.6; pave.box([0.5 + r() * 0.5, 0.06, 0.45 + r() * 0.4], [0xbca183, 0xa98f76, 0xcdb393][i % 3], [Math.cos(t) * d, 0.03 + r() * 0.015, 1.5 + Math.sin(t) * d], [0, r() * 3, 0], 0.03); }
    const pm = pave.mesh(MAT.prop, false); this.scene.add(pm);
    await step();
    const H = (x: number, z: number, ry: number, w: number, h: number, d: number, o: Parameters<typeof house>[3]) => { const q = house(w, h, d, o); this.put(q.group, x, z, ry); this.wall(x, z, w + 0.2, d + 0.2, ry); return q; };
    this.doors = [H(-12.5, -1.5, 0.95, 4.4, 2.9, 3.8, { seed: 3, stairs: true }), H(-8.3, -8, 0.4, 4.6, 3, 4, { seed: 7, dome: true, awning: 0x3f7f7a }), H(-1.6, -10.5, 0.06, 4.8, 2.8, 4, { seed: 11, upper: true })];
    this.inn = H(6.2, -10.6, -0.12, 6.6, 3.3, 4.6, { seed: 5, upper: true, dome: true, awning: 0xb8432f, color: 0xe0c398 });
    H(-14, 6.5, 1.35, 4, 2.7, 3.6, { seed: 13, dome: true }); H(13.2, -13.5, -0.3, 4, 2.6, 3.6, { seed: 17 }); H(-14.5, -11, 0.7, 4, 3, 3.6, { seed: 19, upper: true });
    this.put(skyline(26, 24, 12), -6, -40, 0, 1, -1);
    await step();
    this.put(stable(), ST.x, ST.z, ST.r); this.wall(this.in(0, -1.8).x, this.in(0, -1.8).z, 5.8, 0.5, ST.r); for (const s of [-1, 1]) { const q = this.in(s * 2.75, 0); this.wall(q.x, q.z, 0.25, 3.4, ST.r); }
    const cp = this.in(0, 0.1); this.put(this.crib, cp.x, cp.z, ST.r); this.solid(cp.x, cp.z, 0.5);
    const lp = this.in(0, 0.4, 2.1); this.stableLight.position.copy(lp); this.scene.add(this.stableLight);
    this.put(well(), 0, 1.5, 0.2); this.solid(0, 1.5, 1.1);
    const hay = cart('hay'); this.put(hay.group, -7.5, 6.2, 1.9); this.wall(-7.5, 6.2, 1.6, 2.1, 1.9); this.put(hayBale(), -9.6, 5.2, 0.4); this.solid(-9.6, 5.2, 0.4); this.put(hayBale(), -5.4, 7.4, 1.2); this.solid(-5.4, 7.4, 0.4);
    const line = new Kit().cyl(0.05, 0.06, 2.1, 0x6b4a32, [-1.3, 1, 0]).cyl(0.05, 0.06, 2.1, 0x6b4a32, [1.3, 1, 0]).cyl(0.012, 0.012, 2.6, 0xd8c8a4, [0, 1.95, 0], [0, 0, Math.PI / 2]).box([0.7, 0.8, 0.03], 0xe9dcc0, [-0.75, 1.52, 0], [0, 0, 0.02], 0.01).box([0.5, 0.62, 0.03], 0x7f9a8a, [0.95, 1.62, 0], [0, 0, -0.02], 0.01);
    this.put(line.mesh(), 10.6, -5.8, -0.4);
    [[-3.6, -7.6], [3.3, -7.6], [-10.9, -4.2], [8.9, -7.8]].forEach(([x, z], i) => { const j = jar([0xb5673f, 0x9a5a3a, 0xc98a5a][i % 3]); this.put(j, x, z, i, 1 + (i % 2) * 0.35); this.solid(x, z, 0.25); });
    for (const [x, z, y] of [[4.2, -7.2, 2.35], [-7.2, -5.4, 2.2], [-9.9, 0.4, 2.1], [-1.6, -7.9, 2.2]]) { const l = lantern(9, 9); this.put(l.group, x, z, 0, 1.25, y); this.lamps.push(l); }
    const spot = (r0: number, r1: number, s0: number, s1: number) => () => { const t = r() * 6.28, d = r0 + r() * (r1 - r0), x = 2 + Math.cos(t) * d, z = Math.sin(t) * d - 2; if (z > 11 || Math.hypot(x - ST.x, z - ST.z) < 6) return null; return { x, z, y: this.ground(x, z) - 0.05, s: s0 + r() * (s1 - s0), r: r() * 6 }; };
    const ol = this.spots(9, spot(21, 32, 0.9, 1.4)); this.scatter(oliveTrunk(), MAT.prop, ol); this.scatter(oliveLeaves(), MAT.leaf, ol); this.scatter(cypress(), MAT.leaf, this.spots(16, spot(20, 34, 0.9, 1.5)));
    this.scatter(bush(), MAT.leaf, this.spots(26, spot(17, 28, 0.6, 1.2))); this.scatter(rockGeo(2), MAT.prop, this.spots(26, spot(17, 30, 0.4, 1.4))); this.scatter(tuftGeo(0x59603c, 0xb5ae74), MAT.grass, this.spots(this.ctx.engine.low ? 700 : 2200, spot(13, 28, 0.6, 1.3)), false);
    for (const [x, z] of [[-4.6, -11.5], [18.5, 5.5]]) { const p = new THREE.Mesh(palmGeo(), palmMat); p.castShadow = true; this.put(p, x, z, x, 1.2); this.solid(x, z, 0.3); }
    await step();
    this.donkey = this.beast(new Animal('donkey', { blanket: 0xb8432f }), -2.4, 5.8, 2.3); this.person('mary', -1.1, 5.2, 2.6).pose = 'pray'; this.waiting = [this.solid(-1.1, 5.2, 0.3), this.solid(-2.4, 5.8, 0.6)];
    await step();
    const j = this.person('joseph', 0.6, 5, Math.PI); this.followPlayer(j);
    for (const [n, i] of [['elder', 0], ['woman', 1], ['shepherd3', 2]] as const) { const f = this.person(n, 0, 0); f.root.visible = false; const d = this.doorOf(this.doors[i], 0.15); f.snap(d.x, d.y, d.z, this.doors[i].group.rotation.y); }
    await step();
    const k = this.person('innkeeper', 0, 0); k.root.visible = false; const d = this.doorOf(this.inn, 0.2); k.snap(d.x, d.y, d.z, this.inn.group.rotation.y);
    this.ox = this.beast(new Animal('ox'), this.in(0.4, 2.7).x, this.in(0.4, 2.7).z, ST.r + 1.7);
    this.placeScrolls([[-12.2, 10.2], [3.4, -6.6], [18.3, 7.6]]);
    this.addMotes(new Motes(70, new THREE.Vector3(28, 6, 24), 0xffcf8a, 2.6, new THREE.Vector3(0.12, 0.04, 0), { blink: true, opacity: 0.8 })); audio.wind(0.018);
  }
  private doorOf(h: House, out: number) { return h.group.localToWorld(h.door.clone().add(new THREE.Vector3(0, 0, out))); }
  tick(dt: number) {
    this.lamps.forEach((l, i) => l.update(this.t + i * 3)); this.oxTrail?.update(this, dt);
    if (this.stableLight.userData.on) this.stableLight.intensity = this.stableLight.userData.on * (0.94 + 0.06 * Math.sin(this.t * 9));
    if (this.working) { const L = this.left; ui.goal('Get the stable ready', { list: [['Fresh straw', ...L.straw], ['Warm blanket', ...L.blanket], ['Water', ...L.water], ['A lantern', ...L.lamp], ['Move the ox', ...L.ox]] }); }
  }
  private async knock(i: number, lines: [string, string][]) {
    const h = this.doors[i], d = this.doorOf(h, 0.5), who = (['elder', 'woman', 'shepherd3'] as const)[i];
    await this.interact('Knock', d, 1.9); this.canMove = false; this.player.face(this.doorOf(h, -1)); audio.sfx('knock');
    await this.wait(0.9); const f = this.cast[who]!; f.root.visible = true; this.player.pos.copy(this.doorOf(h, 2)); this.player.pos.y = this.ground(this.player.pos.x, this.player.pos.z);
    await this.talk(lines.map(([a, t]) => [a === 'j' ? 'joseph' : who, t])); f.root.visible = false; h.lit(false); audio.sfx('thud'); this.canMove = true;
  }
  private carry(o: THREE.Object3D, job: Job) { this.job = job; this.carried = o; o.position.set(0, 0.74, 0.46); o.rotation.set(0, 0, 0); this.player.body.add(o); this.player.pose = 'carry'; audio.sfx('pick'); }
  private async fetch(job: Job, label: string, at: THREE.Vector3, make: () => THREE.Object3D, times = 1) {
    for (let n = 0; n < times; n++) {
      for (;;) { await this.interact(label, at, 2.1); if (!this.job) break; this.bark('innkeeper', 'One thing at a time. My hands are full.', 2600); await this.wait(0.8); }
      this.carry(make(), job); await this.until(() => this.job !== job);
    }
  }
  private async deliver() {
    const spot = this.in(0, 2.2);
    while (Object.values(this.left).some(([a, b]) => a < b)) {
      await this.until(() => !!this.job); this.mark(spot);
      if (this.job === 'ox') { const stall = this.in(-4.6, 1.2); await this.reach(stall, 1.8); this.oxTrail = null; void this.walkTo(this.ox, stall.x, stall.z, 1.6, ST.r + 0.4); }
      else {
        await this.interact('Set it down', spot, 2.3); const o = this.carried!; o.removeFromParent(); this.carried = null; this.player.pose = 'idle';
        if (this.job === 'straw') { const s = straw(this.left.straw[0] ? 0.42 : 2.1, this.left.straw[0] ? 70 : 170, 4); if (this.left.straw[0]) { const p = this.in(0, 0.1, 0.53); s.position.copy(p); s.scale.set(1.1, 1, 0.62); } else { s.position.copy(this.in(0, 0.2)); s.scale.y = 0.6; } s.rotation.y = ST.r; this.scene.add(s); }
        else { const [x, z, y] = { blanket: [1.5, -0.5, 0.02], water: [-1.7, 0.7, 0], lamp: [0, 1.62, 2.2] }[this.job as 'blanket' | 'water' | 'lamp']; const p = this.in(x, z, y); o.position.copy(p); o.rotation.y = ST.r; this.scene.add(o); if (this.job === 'lamp') this.stableLight.userData.on = 13; }
      }
      const jb = this.job!; this.left[jb][0]++; this.job = null; this.mark(null); audio.sfx('scroll'); this.sparks.emit(this.in(0, 1, 0.8), 34, 0xffd68a, { speed: 2.4, spread: 1.4 });
      const tot = Object.values(this.left).reduce((a, [q]) => a + q, 0); if (tot === 3) this.bark('innkeeper', 'It’s starting to look less like a barn.');
    }
  }
  async run() {
    const j = this.player;
    this.look(new THREE.Vector3(-1, 6.5, 17), new THREE.Vector3(0, 1.6, -6), 44, 1); this.snapCamera(); ui.brief('No Room at the Inn', 'The town is full, and the night is getting cold'); await this.wait(4.4);
    await this.talk([['mary', 'Joseph, I think it’s time. The baby is coming.'], ['joseph', 'Stay by the well where it’s light. I’ll knock on every door in Bethlehem.']]);
    this.canMove = true; ui.goal('Knock on the doors'); let n = 0;
    const ask = [this.knock(0, [['x', 'Every mat in this house has a cousin asleep on it. I’m sorry.']]).then(() => n++), this.knock(1, [['j', 'Please. My wife is about to have a baby.'], ['x', 'Oh, you poor things. We have eleven people in one room. Try the inn, past the red awning.']]).then(() => n++), this.knock(2, [['x', 'No room! The census has filled us to the roof.']]).then(() => n++)];
    const pos = this.doors.map((d) => this.doorOf(d, 0.5)), done = [false, false, false]; ask.forEach((a, i) => void a.then(() => (done[i] = true)));
    this.mark(() => { let b = pos[0], m = 1e9; pos.forEach((q, i) => { const d = q.distanceTo(j.pos); if (!done[i] && d < m) { m = d; b = q; } }); return b; });
    await this.until(() => n >= 3); ui.goal('Try the inn'); const door = this.doorOf(this.inn, 0.5);
    await this.go('Knock', door, 2.1); this.canMove = false; audio.sfx('knock'); await this.wait(1); const k = this.cast.innkeeper!; k.root.visible = true;
    j.pos.copy(this.doorOf(this.inn, 2)); j.pos.y = this.ground(j.pos.x, j.pos.z); j.face(k.pos);
    await this.talk([['innkeeper', 'Before you ask: full. Beds, floor and roof. I have a man asleep on the stairs.'], ['joseph', 'Any corner would do. My wife is having a baby. Tonight.'], ['innkeeper', 'Tonight? …Wait. I do have a stable. It’s for animals, but it’s dry, and it’s warm.'], ['joseph', 'We’ll take it, and thank you.'], ['innkeeper', 'Then give me a little while. No child should be born on a dirty floor.']]);
    // Now play as the innkeeper.
    await this.outside(ui.fade(true)); this.unsolid(...this.waiting); j.speed = 0; const w = this.in(1.7, 4.6), m = this.in(3, 4.2); j.snap(w.x, w.y, w.z, ST.r + 2.6); this.cast.mary!.snap(m.x, m.y, m.z, ST.r + 3); const dk = this.in(4.9, 3.6); this.donkey.snap(dk.x, dk.y, dk.z, ST.r + 3.3); const kp = this.in(-1, 5); this.followPlayer(k); k.snap(kp.x, kp.y, kp.z, ST.r + Math.PI); this.snapCamera(); await this.outside(ui.fade(false));
    this.canMove = true; this.moveSpeed = 4.6; this.working = true; ui.bark('', 'You are the innkeeper now. Find what the stable needs and bring it back.', 6000);
    const work = this.deliver();
    void this.fetch('straw', 'Gather straw', this.v(-6.2, 5.4), () => { const s = straw(0.42, 90, 6); s.scale.y = 2; return s; }, 2);
    void this.fetch('blanket', 'Take the blanket', this.v(10.4, -5), () => new Kit().box([0.62, 0.16, 0.42], 0xe9dcc0, [0, 0, 0], [0, 0, 0], 0.06).box([0.63, 0.04, 0.43], 0x4f86cf, [0, 0.02, 0], [0, 0, 0], 0.015).mesh());
    void this.fetch('water', 'Fill a jar', this.v(1.3, 2.4), () => { audio.sfx('splash'); return jar(0x7f9a8a); });
    const lamp = lantern(9, 8); this.put(lamp.group, 4.4, -6.5, 0, 1.3, 0.15); this.lamps.push(lamp); void this.fetch('lamp', 'Take the lantern', this.v(4.4, -6.5), () => lamp.group);
    void (async () => { for (;;) { await this.interact('Lead the ox', () => this.ox.pos, 2.2, 2.1); if (!this.job) break; this.bark('innkeeper', 'I can’t lead an ox with my hands full.', 2600); await this.wait(0.8); } this.job = 'ox'; audio.sfx('pick'); this.oxTrail = new Trail(this.player, this.ox, 2); this.bark('innkeeper', 'Come on, old friend. You’re sharing tonight.'); })();
    await work; this.working = false; ui.goal(null); await this.wait(0.8);
    const q = this.in(-0.6, 3.1); this.canMove = false; k.snap(q.x, q.y, q.z, ST.r + 0.9);
    await this.talk([['innkeeper', 'There. It isn’t a palace, but it’s yours.'], ['mary', 'It’s warm, and it’s kind. That is all we need.']]);
    await this.outside(ui.fade(true)); audio.play('away');
    const pm = this.in(0.95, -0.35), pj = this.in(-0.95, -0.35); this.cast.mary!.snap(pm.x, pm.y, pm.z, ST.r - 0.6); this.cast.mary!.kneel = 1; j.snap(pj.x, pj.y, pj.z, ST.r + 0.6); j.kneel = 0.4; j.pose = 'pray'; j.staff!.visible = false; const b = baby(); b.position.copy(this.in(0, 0.05, 0.6)); b.rotation.set(0.12, ST.r + Math.PI / 2, 0, 'YXZ'); b.scale.setScalar(1.15); this.scene.add(b);
    const ks = this.in(-2, 3.4); k.snap(ks.x, ks.y, ks.z, ST.r + 2.6); const dq = this.in(3.7, 1.5); this.donkey.snap(dq.x, dq.y, dq.z, ST.r - 0.6); this.cast.mary!.lookAt = j.lookAt = b.position.clone(); this.stableLight.userData.on = 17;
    const s = shaft(0.7, 1.9, 9, 0xffe2a6, 0.2); s.mesh.position.copy(this.in(0, 0, 4.5)); this.scene.add(s.mesh); const halo = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(0xffd9a0, 2)); halo.visible = false; b.add(halo); this.sky.starPower = 1.1;
    ui.film(true); this.look(this.in(0.6, 9.5, 3.2), this.in(0, 0, 1.6), 40, 9); this.snapCamera(); await this.outside(ui.fade(false)); this.look(this.in(0.2, 4.6, 1.75), this.in(0, 0, 0.85), 36, 0.35);
    await this.wait(3); await this.verse('And she brought forth her firstborn son, and wrapped him in swaddling clothes, and laid him in a manger.', 'Luke 2:7');
  }
}
