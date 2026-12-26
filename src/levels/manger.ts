import * as THREE from 'three';
import { Level, audio, ui } from './level';
import { MOODS } from '../world/sky';
import { MAT, glow } from '../world/materials';
import { Kit, bush, cypress, hayBale, manger, oliveLeaves, oliveTrunk, palmGeo, palmMat, rockGeo, skyline, stable, straw, terrain, tuftGeo } from '../world/kit';
import { Motes, shaft } from '../world/fx';
import { damp, fbm, smooth } from '../core/math';
import { baby, gift, type Figure, type Gift, type LookName } from '../actors/figure';
import { Animal } from '../actors/animals';

interface Candle { name: string; line: string; at: THREE.Vector3; g: THREE.Group; flame: THREE.Mesh; halo: THREE.Mesh; lit: boolean; who?: LookName; note: string }
/** The finale. Light a candle for each guest, then rest in the finished scene. */
export class Manger extends Level {
  id = 'manger' as const;
  private candles: Candle[] = []; private sel = 0; private lighting = false; private lamp = new THREE.PointLight(0xffa550, 3, 17, 1.35); private want = 5; private beam = shaft(1.1, 3.4, 16, 0xffe6b0, 0); private ray = new THREE.Raycaster(); private pend: Candle | null = null; private held = 0; private free = false; private listener?: (e: PointerEvent) => void; private cam = 0;
  ground(x: number, z: number) { const d = Math.hypot(x, z); return smooth(10, 32, d) * (fbm(x * 0.06, z * 0.06) * 4 + 1.6) * smooth(16, 4, z) + fbm(x * 0.3, z * 0.3) * 0.05 * smooth(3, 7, d); }
  async build(step: () => Promise<void>) {
    this.start(MOODS.night); this.sky.setStar(new THREE.Vector3(0.02, 0.52, -1), 90); this.sky.starPower = 0.7;
    const C = (h: number) => new THREE.Color(h), a = C(0xb18c66), g = C(0x6f7a4c);
    this.scene.add(terrain(90, 80, 0, -10, 0.7, (x, z) => this.ground(x, z), (x, z, _s, c) => { c.copy(a).lerp(g, smooth(6, 15, Math.hypot(x, z) + fbm(x * 0.4, z * 0.4) * 4) * 0.9); }));
    this.put(stable(), 0, 0); this.put(manger(), 0, 0.5); const s = straw(2.6, 260, 4); s.scale.y = 0.6; this.put(s, 0, 0.6);
    const b = baby(); b.scale.setScalar(1.15); b.position.set(0, 0.6, 0.5); b.rotation.set(0.12, Math.PI / 2, 0, 'YXZ'); b.position.x = -0.1; this.scene.add(b); await step();
    this.lamp.position.set(0, 2.15, 1.5); this.scene.add(this.lamp); this.beam.mesh.position.set(0, 8, 0.4); this.scene.add(this.beam.mesh);
    const P = (n: LookName, x: number, z: number, k = 0) => { const f = this.person(n, x, z, Math.atan2(-x, z > 2 ? Math.abs(x) * 0.25 : 0.6 - z)); f.kneel = k; f.lookAt = new THREE.Vector3(0, 0.7, 0.5); return f; };
    P('mary', 0.98, 0.1, 1).pose = 'pray'; await step(); P('joseph', -1.0, 0.0); await step(); P('innkeeper', -1.95, -0.7).pose = 'hold'; await step();
    P('shepherd', -2.05, 2.9, 1); await step(); P('shepherd2', -3.35, 2.35); await step(); P('melchior', 2.05, 2.95, 1).pose = 'hold'; await step(); P('caspar', 3.35, 2.35).pose = 'hold'; await step(); P('balthazar', 4.6, 2.9).pose = 'hold'; await step();
    const an = P('angel', 0, -1.2); an.pos.y = 3.35; an.pose = 'open'; an.lookAt = null; an.heading = an.root.rotation.y = 0;
    const face = (x: number, z: number) => Math.atan2(-x, 0.5 - z); this.beast(new Animal('donkey'), 1.85, -0.7, face(1.85, -0.7) + 0.5); await step(); this.beast(new Animal('ox'), -5.5, 0.7, face(-5.5, 0.7) + 0.2); await step(); this.beast(new Animal('lamb', { scale: 0.62 }), -0.75, 2.35, face(-0.75, 2.35)); this.beast(new Animal('sheep'), -4.6, 3.3, face(-4.6, 3.3)); this.beast(new Animal('sheep', { scale: 0.92 }), -3.5, 4.4, face(-3.5, 4.4)); this.beast(new Animal('camel', { blanket: 0x2f8d7d }), 6.6, -0.2, face(6.6, -0.2) + 0.1); await step();
    (['gold', 'frankincense', 'myrrh'] as Gift[]).forEach((k, i) => this.put(gift(k), 0.75 + i * 0.42, 1.65 + (i % 2) * 0.16, i)); this.put(hayBale(), -5.6, 1.4, 0.5); this.put(hayBale(), 4.7, -1.2, 1.1);
    const r = this.r, spot = (d0: number, d1: number, s0: number, s1: number) => () => { const t = r() * 6.28, d = d0 + r() * (d1 - d0), x = Math.cos(t) * d, z = Math.sin(t) * d; return z > 9 ? null : { x, z, y: this.ground(x, z) - 0.05, s: s0 + r() * (s1 - s0), r: r() * 6 }; };
    this.scatter(tuftGeo(0x4c5a38, 0xa9ae70), MAT.grass, this.spots(this.ctx.engine.low ? 1200 : 4200, spot(7, 30, 0.6, 1.4)), false); const ol = this.spots(10, spot(11, 28, 0.9, 1.5)); this.scatter(oliveTrunk(), MAT.prop, ol); this.scatter(oliveLeaves(), MAT.leaf, ol); this.scatter(cypress(), MAT.leaf, this.spots(14, spot(14, 32, 1, 1.6))); this.scatter(rockGeo(2), MAT.prop, this.spots(30, spot(9, 28, 0.3, 1.5))); this.scatter(bush(), MAT.leaf, this.spots(24, spot(8, 26, 0.6, 1.3)));
    for (const [x, z] of [[-7.6, -2.6], [8.6, -3.4]]) { const p = new THREE.Mesh(palmGeo(), palmMat); p.castShadow = true; this.put(p, x, z, x, 1.25); } this.put(skyline(30, 26, 8), 0, -48, 0, 1, -1);
    const C2: [string, string, number, number, LookName | undefined, string][] = [
      ['Mary', 'I said yes to an angel, and now I am holding the answer.', 0.72, 1.35, 'mary', 'G4'], ['Joseph', 'I had nothing to give him but my name and my two hands. He can have both.', -0.8, 1.3, 'joseph', 'A4'], ['The innkeeper', 'I said there was no room. I’m so glad I was wrong.', -1.75, 0.6, 'innkeeper', 'G4'], ['The young shepherd', 'I left the flock to come here. I think he’s a shepherd, too.', -1.55, 3.45, 'shepherd', 'E4'], ['The old shepherd', 'All my life I have watched the dark. Tonight it turned to light.', -2.8, 3.0, 'shepherd2', 'D5'], ['Melchior', 'Gold, for a king who sleeps on straw.', 1.55, 3.5, 'melchior', 'B4'], ['Caspar', 'Frankincense, for the prayers of everyone who waited.', 2.8, 3.0, 'caspar', 'C5'], ['Balthazar', 'Myrrh, for a love that will cost him everything.', 4.0, 3.5, 'balthazar', 'G4'], ['The animals', 'They gave up their supper dish, and they don’t mind one bit.', -4.3, 2.2, undefined, 'E4'], ['The angel', 'Glory to God in the highest, and on earth peace.', 0.0, 2.15, 'angel', 'C5']];
    for (const [name, line, x, z, who, note] of C2) {
      const gr = new THREE.Group(), k = new Kit().cyl(0.055, 0.06, 0.24, 0xf6e8c8, [0, 0.15, 0], [0, 0, 0], 14).cyl(0.12, 0.09, 0.04, 0x9a6a3c, [0, 0.03, 0], [0, 0, 0], 16).cyl(0.006, 0.006, 0.05, 0x2a1c14, [0, 0.29, 0], [0, 0, 0], 5); gr.add(k.mesh(MAT.figure, false));
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), glow(0xffb85c, 5)); flame.position.y = 0.345; flame.scale.set(1, 1.9, 1); flame.visible = false; const halo = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(1.6), transparent: true, depthWrite: false })); halo.position.y = 0.05; gr.add(flame, halo); this.put(gr, x, z, 0, 1.2); this.candles.push({ name, line, at: gr.position, g: gr, flame, halo, lit: false, who, note });
    }
    this.addMotes(new Motes(130, new THREE.Vector3(18, 8, 16), 0xffdf9e, 2.6, new THREE.Vector3(0.04, -0.12, 0.02), { opacity: 0.8 })); ui.found(0, 0);
    this.listener = (e) => { if (this.lighting) this.pick(e); }; this.ctx.engine.renderer.domElement.addEventListener('pointerdown', this.listener);
  }
  dispose() { if (this.listener) this.ctx.engine.renderer.domElement.removeEventListener('pointerdown', this.listener); super.dispose(); }
  focus() { return new THREE.Vector3(0, 0, 1); }
  private pick(e: PointerEvent) {
    const c = this.ctx.engine.camera; this.ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), c); let best: Candle | null = null, m = 0.62;
    for (const q of this.candles) { if (q.lit) continue; const pts = [q.at.clone().setY(q.at.y + 0.2)]; if (q.who) pts.push(this.headOf(this.cast[q.who]!), this.cast[q.who]!.pos.clone().setY(this.cast[q.who]!.pos.y + 0.7)); for (const p of pts) { const d = this.ray.ray.distanceToPoint(p); if (d < m) { m = d; best = q; } } }
    if (best) this.pend = best;
  }
  /** Films a speaker from the audience's side, where nobody stands in the way, and turns them to it. Returns a function that turns them back. */
  private closeUp(f: Figure, who: LookName) {
    const h = this.headOf(f), dist = (who === 'angel' ? 5 : 3.5) * (this.ctx.engine.camera.aspect < 0.8 ? 1.5 : 1), eye = h.clone().addScaledVector(new THREE.Vector3(0, 3.1, 11.2).sub(h).normalize(), dist);
    if (who === 'angel') eye.y = h.y - 0.2;
    this.look(eye, h.clone().setY(h.y - 0.34), 34, 3.2);
    const was = f.heading, at = f.lookAt, open = who === 'mary' || who === 'joseph' ? 1.1 : 0.6, a = Math.atan2(eye.x - f.pos.x, eye.z - f.pos.z), d = Math.atan2(Math.sin(was - a), Math.cos(was - a));
    f.heading = a + THREE.MathUtils.clamp(d, -open, open); f.lookAt = eye;
    return () => { f.heading = was; f.lookAt = at; };
  }
  private showSelection() { const q = this.candles[this.sel]; if (!q || q.lit) return; const s = q.at.clone().setY(q.at.y + 0.7).project(this.ctx.engine.camera); ui.prompt(`Light a candle for ${q.name === 'The animals' ? 'the animals' : q.name.replace(/^The /, 'the ')}`, (s.x * 0.5 + 0.5) * innerWidth, (0.5 - s.y * 0.5) * innerHeight); }
  update(dt: number) { super.update(dt); if (this.lighting) this.showSelection(); }
  tick(dt: number) {
    this.lamp.intensity = damp(this.lamp.intensity, this.want * (0.96 + 0.05 * Math.sin(this.t * 8) * Math.sin(this.t * 5.1)), 3, dt); this.cast.angel!.pos.y = 3.35 + Math.sin(this.t * 1.1) * 0.1;
    this.candles.forEach((q, i) => { q.halo.visible = !q.lit && this.lighting; const on = i === this.sel; q.halo.scale.setScalar(on ? 1.5 + Math.sin(this.t * 4) * 0.12 : 1); (q.halo.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0.4; if (q.lit) q.flame.scale.set(1, 1.9 + Math.sin(this.t * 10 + i) * 0.16, 1); });
    if (this.free) { this.cam += dt * 0.1; const far = innerWidth < innerHeight ? 17 : 12, a = Math.sin(this.cam) * 0.14 + this.ctx.input.orbit; this.look(new THREE.Vector3(Math.sin(a) * far, 3.2, 0.5 + Math.cos(a) * far), new THREE.Vector3(0, 2.1, 0.3), innerWidth < innerHeight ? 64 : 38, 1.6); }
    if (!this.lighting) return; this.btn = 'Light'; const inp = this.ctx.input; this.held -= dt;
    if (Math.abs(inp.x) > 0.5 && this.held <= 0) { this.held = 0.26; const o = this.candles.map((q, i) => ({ i, x: q.at.x, lit: q.lit })).filter((q) => !q.lit).sort((p, q) => p.x - q.x), k = o.findIndex((q) => q.i === this.sel); this.sel = o[(k + (inp.x > 0 ? 1 : -1) + o.length) % o.length].i; audio.sfx('tick'); } if (Math.abs(inp.x) < 0.3) this.held = 0;
    if (inp.action()) this.pend = this.candles[this.sel];
  }
  async run() {
    this.look(new THREE.Vector3(5.5, 5.4, 16), new THREE.Vector3(0, 3, -1), 44, 1); this.snapCamera(); ui.brief('Silent Night', 'The wise men came later, but tonight there’s a place for everyone'); await this.wait(4.4);
    const portrait = innerWidth < innerHeight, home = () => this.look(new THREE.Vector3(0, 3.1, portrait ? 17 : 11.2), new THREE.Vector3(0, 1.35, 0.6), portrait ? 54 : 40, 1.8); home(); ui.film(false); await this.wait(1.8); this.lighting = true;
    ui.bark('', document.body.classList.contains('touch') ? 'Tap each person to light a candle for them.' : 'Click each person to light a candle, or use the arrow keys and Space.', 6500);
    for (let n = 0; n < this.candles.length; n++) {
      ui.goal('Light the candles', { list: [['Candles lit', n, 10]] }); await this.until(() => !!this.pend); const q = this.pend!; this.pend = null; this.lighting = false; ui.prompt(null); q.lit = true; q.flame.visible = true; this.want += 2.2; audio.note(q.note, 0.3, 2.6); audio.note(q.note, 0.12, 3.4); this.sparks.emit(q.at.clone().setY(q.at.y + 0.45), 20, 0xffc878, { speed: 1.2 }); this.sky.starPower += 0.06;
      const f = q.who && this.cast[q.who], back = f && this.closeUp(f, q.who!); if (f) f.talking = true; await this.outside(ui.say(q.name, q.line)); if (f) f.talking = false; if (back) back(); this.ctx.input.flush(); home(); const nx = this.candles.findIndex((c) => !c.lit); this.sel = Math.max(0, nx); this.lighting = nx >= 0;
    }
    ui.goal(null); this.lighting = false; ui.film(true); audio.sfx('glow'); this.look(new THREE.Vector3(0, 3.6, portrait ? 18 : 13), new THREE.Vector3(0, 2.4, 0), portrait ? 58 : 38, 0.7); void this.tween(5, (k) => { this.beam.mat.uniforms.a.value = 0.3 * k; this.sky.starPower = 1.3 + k * 0.3; }); await this.wait(3);
    await this.verse('For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.', 'John 3:16'); await this.wait(0.8); await this.verse('Merry Christmas', 'The Nativity Adventure'); ui.film(false); this.free = true;
    ui.prompt(null); await this.wait(1.2); await new Promise<void>((res) => ui.keepsake((from) => this.card(from), res));
  }
  private shotImg?: HTMLCanvasElement;
  private card(from: string) {
    this.shotImg ??= this.ctx.engine.capture(this.scene); const s = this.shotImg, c = document.createElement('canvas'), W = 1500, H = 1050, x = c.getContext('2d')!; c.width = W; c.height = H; x.fillStyle = '#f3e4c1'; x.fillRect(0, 0, W, H);
    const m = 44, ih = 748, iw = W - m * 2, k = Math.max(iw / s.width, ih / s.height); x.save(); x.beginPath(); x.roundRect(m, m, iw, ih, 10); x.clip(); x.drawImage(s, m + (iw - s.width * k) / 2, m + (ih - s.height * k) / 2, s.width * k, s.height * k); x.restore(); x.fillStyle = '#2b1c16'; x.textAlign = 'center'; x.font = "92px 'IM Fell English', Georgia, serif"; x.fillText('Merry Christmas', W / 2, 912); x.fillStyle = '#b8432f'; x.font = "italic 42px 'IM Fell English', Georgia, serif"; x.fillText(from || 'Unto us a child is born', W / 2, 984); return c.toDataURL('image/jpeg', 0.9);
  }
}
