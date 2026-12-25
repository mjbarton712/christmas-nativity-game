import * as THREE from 'three';
import { Level } from './level';
import { MOODS } from '../world/sky';
import { MAT } from '../world/materials';
import { bush, cypress, lantern, oliveLeaves, oliveTrunk, palmGeo, palmMat, rockGeo, skyline, terrain, tuftGeo } from '../world/kit';
import { Motes } from '../world/fx';
import { fbm, smooth } from '../core/math';
import { Figure } from '../actors/figure';
import { Animal } from '../actors/animals';

/** The living picture behind the title. */
export class Title extends Level {
  id = 'title' as const;
  private donkey!: Animal; private joseph!: Figure; private lamp = lantern(16, 13);
  ground(x: number, z: number) { return fbm(x * 0.045 + 3, z * 0.045) * 3.2 * smooth(3, 16, Math.abs(z - 1 - Math.sin(x * 0.12) * 1.5)) + fbm(x * 0.3, z * 0.3) * 0.12 - smooth(-10, -40, z) * 5; }
  async build(step: () => Promise<void>) {
    this.start(MOODS.night);
    this.sky.setStar(new THREE.Vector3(0.36, 0.2, -1), 84);
    this.scene.add(terrain(150, 120, 0, -30, 0.9, (x, z) => this.ground(x, z), (x, z, s, c) => {
      const p = smooth(2.2, 1.1, Math.abs(z - 1 - Math.sin(x * 0.12) * 1.5)); c.set(0x8c7657).lerp(new THREE.Color(0x66704f), smooth(-0.2, 0.4, fbm(x * 0.1, z * 0.1))).lerp(new THREE.Color(0xc0a07c), p * 0.8); if (s > 0.1) c.lerp(new THREE.Color(0x8a7a6c), 0.5);
    }));
    await step();
    const town = this.put(skyline(34, 24, 5), 26, -66, 0, 1, 1.5); town.position.y = -3;
    const r = this.r, open = (x: number, z: number) => Math.abs(z - 1 - Math.sin(x * 0.12) * 1.5) > 2.2;
    const spot = (s0: number, s1: number, z0 = -34, z1 = 6) => () => { const x = (r() - 0.5) * 80, z = z0 + r() * (z1 - z0); return open(x, z) ? { x, z, y: this.ground(x, z) - 0.05, s: s0 + r() * (s1 - s0), r: r() * 6 } : null; };
    this.scatter(tuftGeo(0x4c5a3a, 0xa8aa72), MAT.grass, this.spots(this.ctx.engine.low ? 1500 : 5200, spot(0.8, 1.7, -30, 9)), false);
    this.scatter(rockGeo(1), MAT.prop, this.spots(26, spot(0.3, 1.2))); this.scatter(rockGeo(2), MAT.prop, this.spots(22, spot(0.2, 0.9)));
    this.scatter(bush(), MAT.leaf, this.spots(26, spot(0.7, 1.4)));
    const olive = this.spots(7, spot(0.9, 1.5, -30, -4)); this.scatter(oliveTrunk(), MAT.prop, olive); this.scatter(oliveLeaves(), MAT.leaf, olive);
    this.scatter(cypress(), MAT.leaf, this.spots(9, spot(0.9, 1.5, -34, -12)));
    const pg = new THREE.Mesh(palmGeo(), palmMat); pg.castShadow = true; this.put(pg, -9.5, -1.5, 0.6, 1.35);
    await step();
    this.donkey = this.beast(new Animal('donkey', { blanket: 0xb8432f }), -4, 1, Math.PI / 2);
    const mary = new Figure('mary'); mary.root.position.y = -0.5; mary.pose = 'pray'; this.donkey.seat.add(mary.root); this.actors.push(mary);
    await step();
    this.joseph = this.person('joseph', -1.6, 1, Math.PI / 2); this.joseph.staff!.add(this.lamp.group); this.lamp.group.position.set(0, 0.78, 0.17);
    this.addMotes(new Motes(90, new THREE.Vector3(34, 8, 26), 0xffcf7a, 3, new THREE.Vector3(0.15, 0.05, 0), { blink: true }));
  }
  tick() {
    // They walk the ridge, wrapping around out of sight.
    const x = ((this.t * 0.75 + 30) % 62) - 31, z = 1 + Math.sin(x * 0.12) * 1.5, zd = 1 + Math.sin((x - 2.2) * 0.12) * 1.5;
    const h = Math.PI / 2 - Math.cos(x * 0.12) * 0.18;
    this.joseph.pos.set(x, this.ground(x, z), z); this.joseph.speed = 1.1; this.joseph.heading = h;
    this.donkey.pos.set(x - 2.2, this.ground(x - 2.2, zd), zd); this.donkey.speed = 1.0; this.donkey.heading = h; this.lamp.update(this.t);
    const a = this.ctx.engine.camera.aspect < 0.9;
    this.look(new THREE.Vector3(Math.sin(this.t * 0.07) * 1.2, 2.7 + Math.sin(this.t * 0.11) * 0.2, a ? 17 : 13.5), new THREE.Vector3(a ? 6.2 : 1.5, a ? -0.6 : -0.15, -8), 40, 1.5);
  }
  focus() { return new THREE.Vector3(0, 0, -2); }
  async run() { /* only scenery */ }
}
