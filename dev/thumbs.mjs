// Shoots the chapter card art from the running game: node dev/thumbs.mjs (needs `npm run dev` and Playwright)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const T = mkdtempSync(tmpdir() + '/nativity-'), OUT = process.env.OUT ?? 'src/assets';
const S = {
  road: `L.trail={update(){}};const X=L.path(-20);L.player.snap(X+.9,L.ground(X+.9,-20),-20,2.9);L.donkey.snap(X-.7,L.ground(X-.7,-18.6),-18.6,2.9);L.look(V(X+1.6,L.ground(X+1.6,-26)+1.7,-26.6),V(X,L.ground(X,-19)+.15,-19),44);`,
  inn: `L.player.snap(5.6,0,-6.4,3.1);L.look(V(4,3.6,3),V(5.6,.2,-9),52);`,
  fields: `L.heaven=.9;L.host.visible=true;L.hostOn=1;const a=L.cast.angel;a.root.visible=true;L.angelY=L.ground(0,-8)+3.4;L.cast.shepherd.snap(1.2,L.ground(1.2,2),2,3.1);L.cast.shepherd.pose='raise';L.look(V(1.2,2.2,9),V(.6,3.0,-8),52);`,
  star: `L.sky.starPower=1.2;L.sky.setStar(V(.16,.36,-1),74);L.riders[0].a.pos.x=2;L.riders[2].a.pos.x=-2;L.look(V(-1.6,L.ground(0,8)+2.4,10.5),V(0,L.ground(0,0)+1.5,0),58);`,
  manger: `L.candles.forEach(c=>{c.lit=true;c.flame.visible=true});L.want=22;L.beam.mat.uniforms.a.value=.25;L.look(V(0,2.7,10),V(0,1.5,0),50);`,
};
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 780 }, deviceScaleFactor: 1.5 });
await p.goto('http://localhost:3000/'); await p.waitForSelector('.title', { timeout: 20000 });
for (const [id, code] of Object.entries(S)) {
  await p.evaluate((id) => { game.play(id); }, id);
  await p.waitForFunction((id) => game.level?.id === id, id, { timeout: 20000 }); await p.waitForTimeout(900);
  await p.evaluate((code) => { const L = game.level; L.waits = []; const V = (x, y, z) => L.sky.sun.position.clone().set(x, y, z); eval(code); L.snapCamera(); document.querySelector('#hud').style.display = 'none'; }, code);
  await p.waitForTimeout(2200); await p.screenshot({ path: `${T}/${id}.png` });
}
await b.close();
// Written last, because changing src/ reloads the dev server's page.
for (const id of Object.keys(S)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${T}/${id}.png`, '-q:v', '4', `${OUT}/${id}.jpg`]);
