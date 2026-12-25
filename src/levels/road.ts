import * as THREE from 'three';
import { Level, Trail, audio, ui, clamp } from './level';
import { MOODS } from '../world/sky';
import { MAT } from '../world/materials';
import { bush, cart, cypress, house, jar, lantern, oliveLeaves, oliveTrunk, rockGeo, skyline, terrain, tuftGeo, well } from '../world/kit';
import { Motes } from '../world/fx';
import { fbm, noise, smooth } from '../core/math';
import { Figure } from '../actors/figure';
import { Animal } from '../actors/animals';

const END = -190;
/** Chapter 1. Lead the donkey from dusk into night, keeping the lantern fed. */
export class Road extends Level {
  id = 'road' as const;
  private donkey!: Animal; private mary!: Figure; private lamp = lantern(20, 15); private trail!: Trail;
  private oil = 1; private drain = false; private warned = false; private dust!: Motes; private flies!: Motes;
  private wagon = cart('goods'); private town = house(5, 3, 4, { seed: 2, upper: true, dome: true });
  path(z: number) { return Math.sin(z * 0.043) * 8 * smooth(4, -14, z) + Math.sin(z * 0.019 + 1) * 6 - 5; }
  ground(x: number, z: number) {
    const d = Math.abs(x - this.path(z));
    return smooth(4.5, 22, d) * (4 + fbm(x * 0.05, z * 0.05) * 6) + Math.sin(z * 0.035) * 1.1 + fbm(x * 0.28, z * 0.28) * 0.16 * smooth(1.2, 4, d);
  }
  bound(p: THREE.Vector3) { const c = this.path(p.z), m = 10.5; p.x = clamp(p.x, c - m, c + m); p.z = clamp(p.z, END - 4, 7); }
  async build(step: () => Promise<void>) {
    this.start(MOODS.dusk); this.view.dist = 13; this.view.pitch = 0.4; this.view.ahead = -0.2;
    this.sky.setStar(new THREE.Vector3(0.05, 0.42, -1), 78); this.sky.starPower = 0;
    const C = (h: number) => new THREE.Color(h), sand = C(0xc79c70), hill = C(0xa88660), green = C(0x8a8c5a), path = C(0xe2bd90), stone = C(0x9b8574);
    this.scene.add(terrain(96, 270, -4, -98, 0.85, (x, z) => this.ground(x, z), (x, z, s, c) => {
      const d = Math.abs(x - this.path(z)) + noise(x * 0.7, z * 0.7) * 0.5;
      c.copy(sand).lerp(hill, smooth(4, 14, d)).lerp(green, smooth(0, 0.45, fbm(x * 0.09 + 5, z * 0.09)) * smooth(2, 6, d) * 0.75).lerp(path, smooth(2, 1, d)).lerp(stone, smooth(0.06, 0.2, s) * 0.7);
    }));
    await step();
    const r = this.r, spot = (d0: number, d1: number, s0: number, s1: number) => () => { const z = 12 - r() * 222, x = this.path(z) + (r() > 0.5 ? 1 : -1) * (d0 + r() ** 1.4 * (d1 - d0)); return { x, z, y: this.ground(x, z) - 0.06, s: s0 + r() * (s1 - s0), r: r() * 6.28 }; };
    const low = this.ctx.engine.low;
    this.scatter(tuftGeo(0x6b6a42, 0xc9b979), MAT.grass, this.spots(low ? 2600 : 9000, spot(1.9, 19, 0.7, 1.6)), false);
    const rocks = this.spots(44, spot(3, 10, 0.5, 1.2)); rocks.forEach((s) => this.solid(s.x, s.z, 0.5 * s.s)); this.scatter(rockGeo(1), MAT.prop, rocks.slice(0, 22)); this.scatter(rockGeo(3), MAT.prop, rocks.slice(22));
    this.scatter(rockGeo(2), MAT.prop, this.spots(60, spot(11, 24, 0.9, 3.2)));
    const pebbles = this.spots(160, spot(1.6, 8, 0.07, 0.2)); this.scatter(rockGeo(2), MAT.prop, pebbles, false);
    const olives = this.spots(38, spot(4.4, 20, 0.85, 1.4)); olives.forEach((s) => this.solid(s.x, s.z, 0.3)); this.scatter(oliveTrunk(), MAT.prop, olives); this.scatter(oliveLeaves(), MAT.leaf, olives);
    this.scatter(cypress(), MAT.leaf, this.spots(30, spot(8, 24, 0.9, 1.6))); this.scatter(bush(), MAT.leaf, this.spots(90, spot(2.8, 18, 0.6, 1.4)));
    await step();
    const p = (z: number, dx = 0): [number, number] => [this.path(z) + dx, z];
    this.put(skyline(38, 27, 9), this.path(END) + 1, END - 42, 0, 1, 2);
    for (const [dx, s, ry] of [[-6.4, 4, 0.5], [6.6, 6, -0.55]] as const) { const h = house(4.2, 2.8, 3.6, { seed: s, stairs: s === 6, dome: s === 4 }); this.put(h.group, this.path(END) + dx, END - 5, ry); this.wall(this.path(END) + dx, END - 5, 4.2, 3.6, ry); }
    this.put(this.town.group, this.path(END) - 1, END - 15, 0.1);
    await step();
    this.donkey = this.beast(new Animal('donkey', { blanket: 0xb8432f }), ...p(5.6), Math.PI); this.donkey.onStep = () => { if (this.playing) audio.sfx('hoof'); };
    this.mary = new Figure('mary'); this.mary.root.position.y = -0.5; this.mary.pose = 'pray'; this.donkey.seat.add(this.mary.root); this.actors.push(this.mary); this.cast.mary = this.mary;
    await step();
    const j = this.person('joseph', ...p(3), Math.PI); this.followPlayer(j); j.staff!.add(this.lamp.group); this.lamp.group.position.set(0, 0.78, 0.17); this.trail = new Trail(j, this.donkey, 2.5);
    this.put(this.wagon.group, ...p(-52, 2.1), 0.5); this.wagon.group.rotation.z = 0.16; this.solid(...p(-52, 2.1), 1.2);
    this.person('traveller', ...p(-49.4, 1.2), 2.6);
    this.put(well(), ...p(-104, -4), 0.3); this.solid(...p(-104, -4), 1.15); this.person('woman', ...p(-105.8, -2.2), 0.6);
    for (const [z, dx] of [[-14, 2.4], [-32, -3.6], [-68, 3.2], [-86, -2.6], [-122, 3.8], [-140, -3], [-158, 2.8], [-174, -2.2]]) this.oilJar(...p(z, dx));
    this.placeScrolls([p(-26, 6.6), p(-94, 7.6), p(-150, -7.4)]);
    this.dust = this.addMotes(new Motes(120, new THREE.Vector3(26, 7, 26), 0xffc890, 2, new THREE.Vector3(0.5, 0.05, 0.1), { opacity: 0.5 }));
    this.flies = this.addMotes(new Motes(80, new THREE.Vector3(26, 5, 26), 0xffd77a, 3.2, new THREE.Vector3(0.1, 0.03, 0), { blink: true, opacity: 0 }));
    audio.wind(0.035);
  }
  private oilJar(x: number, z: number) {
    const j = jar(); this.put(j, x, z, 0, 1.15, 0.12);
    this.pickup(j, () => { this.oil = Math.min(1, this.oil + 0.36); audio.sfx('pick'); this.sparks.emit(j.position.clone().setY(j.position.y + 0.3), 22, 0xffb45a); this.warned = false; }, 1.35);
  }
  tick(dt: number) {
    this.trail.update(this, dt);
    const z = this.player.pos.z, k = smooth(-18, -135, z);
    this.sky.blend(MOODS.dusk, MOODS.night, k); this.sky.starPower = smooth(0.55, 1, k);
    (this.dust.mat.uniforms.a.value as number) = 0.5 * (1 - k); this.flies.mat.uniforms.a.value = k;
    if (this.drain && this.canMove) this.oil = Math.max(0, this.oil - dt * 0.026);
    const f = 0.22 + 0.78 * smooth(0, 0.3, this.oil); this.lamp.power = 9 + 14 * k; this.lamp.update(this.t, f);
    this.moveSpeed = this.oil <= 0 ? 2.5 : 4.3;
    if (this.oil < 0.22 && !this.warned && this.canMove) { this.warned = true; this.bark('mary', 'The lantern is getting low. Look for a jar of oil.'); }
    if (this.drain) ui.goal('Follow the road to Bethlehem', { bar: this.oil });
    const slope = this.path(z - 6) - this.path(z); this.view.yaw = THREE.MathUtils.lerp(this.view.yaw, clamp(-slope * 0.045, -0.3, 0.3), 1 - Math.exp(-dt * 1.5));
  }
  async run() {
    const j = this.player.pos;
    this.look(new THREE.Vector3(this.path(-6) + 5, this.ground(this.path(-6) + 5, -4) + 2.2, -4), this.v(this.path(3), 3.5, 1.2), 40); this.snapCamera();
    ui.brief('The Road to Bethlehem', 'Mary and Joseph have walked for days');
    await this.wait(4.4);
    await this.talk([
      ['joseph', 'Caesar wants everyone counted, each in the town of his family. For us, that is Bethlehem.'],
      ['mary', 'The angel said, “Fear not.” I have thought about those words on every hill since Nazareth.'],
      ['joseph', 'Then we’ll keep walking. Hold on tight. I’ll light the lantern.'],
    ], { side: 0.6 });
    audio.sfx('glow'); this.canMove = true; this.drain = true;
    ui.bark('', document.body.classList.contains('touch') ? 'Drag on the left side to walk. Collect jars of oil for the lantern.' : 'Walk with WASD or the arrow keys. Collect jars of oil for the lantern.', 6500);
    await this.until(() => j.z < -34); this.bark('mary', 'Look how the light turns the hills gold.');
    await this.until(() => j.z < -45); this.mark(this.v(this.path(-49.4) + 1.2, -49.4)); this.bark('traveller', 'You there! Could you lend a hand?');
    await this.interact('Help the traveller', this.v(this.path(-49.4) + 1.2, -49.4), 2.6); this.mark(null);
    await this.talk([['traveller', 'My wheel has sunk to the axle, and my back is older than I am.'], ['joseph', 'I’m a carpenter. Wheels and I understand each other. Lean on it with me.']]);
    this.canMove = false; const w = this.wagon.group, x0 = w.position.x, z0 = w.position.z;
    this.look(new THREE.Vector3(x0 - 4.5, w.position.y + 2.6, z0 + 4.6), new THREE.Vector3(x0, w.position.y + 0.8, z0), 38);
    this.player.pos.set(x0 + 0.7, this.ground(x0 + 0.7, z0 + 1.9), z0 + 1.9); this.player.heading = Math.PI + 0.45; this.player.pose = 'carry';
    await this.mash(document.body.classList.contains('touch') ? 'Tap quickly to push' : 'Press Space quickly to push', (k) => { w.rotation.z = 0.16 * (1 - k); w.position.y = this.ground(x0, z0) + Math.sin(k * 3) * 0.05; this.wagon.wheels.forEach((q) => (q.rotation.z = -k * 2)); });
    this.player.pose = 'staff'; audio.sfx('win'); this.sparks.emit(w.position.clone().setY(w.position.y + 1), 30, 0xffd68a, { speed: 3 });
    await this.talk([['traveller', 'God bless you both! Take this oil. The nights are long out here.'], ['mary', 'Thank you. Safe travels, friend.']]);
    this.oil = 1; audio.sfx('pick'); this.canMove = true;
    await this.until(() => j.z < -70); this.bark('mary', 'He is kicking again. I think he likes the donkey.');
    await this.until(() => j.z < -98); const wp = this.v(this.path(-104) - 2.4, -103); this.mark(wp);
    await this.interact('Draw water', wp, 2.4); this.mark(null);
    this.canMove = false; const wx = this.path(-104) - 4; this.player.snap(wx + 1.55, this.ground(wx + 1.55, -103.6), -103.6, -1.7);
    this.look(new THREE.Vector3(wx + 4.6, this.ground(wx, -104) + 2.4, -99.4), this.v(wx + 0.4, -104, 0.9), 38);
    await this.timing(document.body.classList.contains('touch') ? 'Tap in the bright zone to pull the rope' : 'Press Space in the bright zone to pull the rope', 3, (n) => { audio.sfx('splash'); audio.note(['D4', 'F#4', 'A4'][n - 1]); this.sparks.emit(this.v(wx, -104, 0.9), 12, 0x9cc8ff); });
    audio.sfx('win');
    await this.talk([['woman', 'Drink, dear. How long until the baby comes?'], ['mary', 'Soon. Perhaps tonight.'], ['woman', 'Tonight! Then hurry. Bethlehem is just past the last hill.']]);
    this.canMove = true;
    await this.until(() => j.z < -128); this.bark('joseph', 'An angel told me to name him Jesus, because he will save his people.');
    await this.until(() => j.z < -152); this.bark('mary', 'Joseph, that star. Was it there last night?');
    await this.reach(this.v(this.path(END + 4), END + 4), 3.4); this.drain = false; ui.goal(null);
    this.canMove = false; const e = this.path(END);
    this.look(new THREE.Vector3(e + 1.5, this.ground(e, END) + 3.4, END + 15), new THREE.Vector3(e, this.ground(e, END) + 3.4, END - 14), 42, 1.4); ui.film(true);
    await this.wait(2.6);
    await this.talk([['joseph', 'Bethlehem. The city of David.'], ['mary', 'So many lamps in the windows. Surely someone has a room for us.']], { shot: false, keep: true });
    await this.verse('And so it was, that, while they were there, the days were accomplished that she should be delivered.', 'Luke 2:6');
  }
}
