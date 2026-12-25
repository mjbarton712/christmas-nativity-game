import { Engine } from './core/engine';
import { Input } from './core/input';
import { audio } from './core/audio';
import { save, type ChapterId } from './core/save';
import { CHAPTERS, chapter } from './content/story';
import { ui } from './ui/ui';
import type { Ctx, Level } from './levels/level';
import { Title } from './levels/title';
import { Road } from './levels/road';
import { Inn } from './levels/inn';
import { Fields } from './levels/fields';
import { StarRide } from './levels/star';
import { Manger } from './levels/manger';
import road from './assets/road.jpg';
import inn from './assets/inn.jpg';
import fields from './assets/fields.jpg';
import star from './assets/star.jpg';
import manger from './assets/manger.jpg';

ui.thumbs = { road, inn, fields, star, manger };
const canvas = document.getElementById('game') as HTMLCanvasElement;
const LEVELS: Record<ChapterId, new (c: Ctx) => Level> = { road: Road, inn: Inn, fields: Fields, star: StarRide, manger: Manger };

let engine: Engine;
try { engine = new Engine(canvas); } catch {
  document.getElementById('fade')!.innerHTML = '<p style="opacity:1;padding:24px;text-align:center">This game needs WebGL, which this browser has turned off.</p>';
  throw new Error('WebGL unavailable');
}
const input = new Input(canvas), ctx: Ctx = { engine, input };
let level: Level | null = null, paused = false, token = 0;
document.body.classList.toggle('touch', input.touch);
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock());
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); if (document.hidden && level && level.id !== 'title' && level.playing) pause(); });

const paint = () => new Promise<void>((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });

async function load(make: () => Level): Promise<Level | null> {
  const me = ++token;
  await ui.fade(true, true);
  ui.clear(); ui.close(); level?.dispose(); level = null; paused = false; audio.wind(0);
  const l = make(); await paint(); await l.build(paint);
  if (me !== token) { l.dispose(); return null; }
  engine.renderer.compile(l.scene, engine.camera); await paint();
  l.snapCamera(); l.playing = true; input.flush(); input.orbit = 0; level = l;
  return l;
}
async function title() {
  audio.play('joy'); const l = await load(() => new Title(ctx, 3)); if (!l) return;
  ui.title({ play: () => { const n = CHAPTERS.find((c) => save.unlocked(c.id) && !save.chapter(c.id).done); if (n) void play(n.id); else chapters(); }, chapters });
  await ui.fade(false);
}
function chapters() { if (level?.id !== 'title') void title().then(() => chapters()); else ui.chapters((id) => void play(id), () => ui.title({ play: () => { const n = CHAPTERS.find((c) => save.unlocked(c.id) && !save.chapter(c.id).done); if (n) void play(n.id); else chapters(); }, chapters })); }

async function play(id: ChapterId) {
  audio.play(chapter(id).song);
  let mine: Level;
  const l = await load(() => { ui.hudStart(); ui.found(save.chapter(id).scrolls.length, chapter(id).scrolls.length ? 3 : 0); return (mine = new LEVELS[id](ctx)); });
  if (!l) return;
  if (!document.querySelector('.tools')) ui.hudStart();
  ui.found(save.chapter(id).scrolls.length, chapter(id).scrolls.length ? 3 : 0);
  void ui.fade(false);
  await l.run();
  if (level !== mine!) return;
  const s = save.chapter(id); s.done = true; save.write(); l.playing = false; l.canMove = false; ui.clear();
  const go = { next: () => void play(CHAPTERS[CHAPTERS.findIndex((c) => c.id === id) + 1].id), again: () => void play(id), menu: () => chapters() };
  if (!chapter(id).quiz.length) { await title(); return; }
  const right = await ui.quiz(chapter(id).quiz); if (level !== mine!) return;
  s.quiz = Math.max(s.quiz, right); save.write(); ui.results(id, right, go);
}
function pause() {
  if (!level || level.id === 'title' || paused || !level.playing || ui.screen.innerHTML) return;
  paused = true; const id = level.id as ChapterId;
  ui.pause({ resume: () => { paused = false; ui.close(); input.flush(); }, restart: () => void play(id), leave: () => void title() });
}
ui.onPause = pause;

let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  const dt = Math.min(raw, 0.05) * speed;
  input.poll(dt);
  if (input.escape()) { if (paused) { paused = false; ui.close(); } else pause(); }
  if (!level) return;
  if (!paused) { engine.tick(dt); const n = speed > 1 ? Math.ceil(speed) : 1; for (let i = 0; i < n && level; i++) level.update(dt / n); }
  input.flush();
  if (level) { engine.render(level.scene, dt); engine.adapt(raw); }
}
let speed = 1;
if (import.meta.env.DEV) Object.assign(window, { game: { get level() { return level; }, play, save, ui, input, engine, audio, set speed(v: number) { speed = v; } } });
requestAnimationFrame(frame);
void title();
