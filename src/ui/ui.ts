import './style.css';
import { audio } from '../core/audio';
import { save, type ChapterId } from '../core/save';
import { CHAPTERS, chapter, type Question, type Scroll } from '../content/story';

const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const STAR = (on: boolean) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1l2.6 7.6L22.5 9l-6.2 4.9 2.2 7.7L12 17l-6.5 4.6 2.2-7.7L1.500 9l7.900-.4z"/></svg>`;
const stars = (n: number) => STAR(n > 0) + STAR(n > 1) + STAR(n > 2);
const ICON = {
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
  small: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>',
  scroll: '<svg viewBox="0 0 24 24"><path d="M7 4h11a2 2 0 0 1 2 2v1h-4M16 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1h9M7 4a2 2 0 0 0-2 2v11M9 9h4M9 13h4"/></svg>',
};
const FULL = `<button type="button" class="fs" data-full></button>`;
const doc = document as Document & { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
const isFull = () => !!(document.fullscreenElement ?? doc.webkitFullscreenElement);
/** Fills the whole screen with the game, or goes back. Browsers that can't (such as Safari on iPhone) never show the button. */
function toggleFull() {
  const e = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (isFull()) void (document.exitFullscreen ? document.exitFullscreen().catch(() => {}) : doc.webkitExitFullscreen?.());
  else void (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}) : e.webkitRequestFullscreen?.());
}
export type SkillKind = 'mash' | 'timing';

class UI {
  hud = $('#hud'); screen = $('#screen'); private fadeEl = $('#fade'); act = $('#act');
  private boxEl?: HTMLElement; private typing = 0; private full = false; private nextFn?: () => void;
  private promptEl?: HTMLElement; private arrowEl?: HTMLElement; private barkEl?: HTMLElement; private barkT = 0;
  onPause: () => void = () => {};
  thumbs: Partial<Record<ChapterId, string>> = {};

  constructor() {
    document.addEventListener('pointerover', (e) => { if ((e.target as HTMLElement).closest?.('button:not(:disabled)') !== (e.relatedTarget as HTMLElement | null)?.closest?.('button') && (e.target as HTMLElement).closest?.('button:not(:disabled)')) audio.sfx('tick'); });
    document.body.classList.toggle('can-full', !!(document.fullscreenEnabled ?? doc.webkitFullscreenEnabled));
    document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-full]'); if (b) { b.blur(); toggleFull(); } });
    addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && document.body.classList.contains('can-full') && !(e.target as HTMLElement).closest?.('input[type=text]')) toggleFull(); });
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => this.fullIcon());
  }
  private fullIcon() { const on = isFull(), t = on ? 'Leave full screen' : 'Full screen'; document.querySelectorAll('[data-full]').forEach((b) => { b.innerHTML = on ? ICON.small : ICON.full; b.setAttribute('aria-label', t); b.setAttribute('title', `${t} (F)`); }); }
  async fade(on: boolean, busy = false) {
    this.fadeEl.classList.toggle('busy', busy); this.fadeEl.classList.toggle('on', on);
    await new Promise((r) => setTimeout(r, 720));
  }
  film(on: boolean) { document.body.classList.toggle('film', on); }

  /** Clears everything that belongs to a level. */
  clear() {
    this.hud.innerHTML = ''; this.boxEl = this.promptEl = this.arrowEl = this.barkEl = undefined;
    this.nextFn = undefined; clearInterval(this.typing); clearTimeout(this.barkT);
    this.film(false); this.act.classList.remove('on');
  }
  hudStart() {
    this.clear();
    this.hud.innerHTML = `<div class="goal" hidden></div><div class="tools"><span class="found">${ICON.scroll}<i style="font-style:normal">0/3</i></span>${FULL}<button type="button" id="pause" aria-label="Pause">${ICON.pause}</button></div>`; this.fullIcon();
    $('#pause', this.hud).onclick = () => this.onPause();
  }
  found(n: number, total: number) { const e = $('.found', this.hud); if (e) { e.hidden = !total; $('i', e).textContent = `${n}/${total}`; if (!total) e.style.display = 'none'; } }
  goal(text: string | null, o: { list?: [string, number, number][]; bar?: number; calm?: boolean } = {}) {
    const g = $('.goal', this.hud); if (!g) return;
    g.hidden = !text; if (!text) return;
    const html = `<b>${text}</b>${o.list ? `<ul>${o.list.map(([t, a, b]) => `<li class="${a >= b ? 'ok' : ''}"><span>${t}</span>${b > 1 ? `<span>${a}/${b}</span>` : ''}</li>`).join('')}</ul>` : ''}${o.bar !== undefined ? `<div class="bar"><i></i></div>` : ''}`;
    if (g.dataset.h !== html) { g.innerHTML = html; g.dataset.h = html; }
    if (o.bar !== undefined) { const b = $('.bar', g); (b.firstElementChild as HTMLElement).style.width = `${o.bar * 100}%`; b.classList.toggle('low', !o.calm && o.bar < 0.25); }
  }
  prompt(text: string | null, x = 0, y = 0) {
    if (!text) { this.promptEl?.remove(); this.promptEl = undefined; return; }
    if (!this.promptEl) { this.promptEl = document.createElement('div'); this.promptEl.className = 'prompt'; this.hud.append(this.promptEl); }
    if (this.promptEl.dataset.t !== text) { this.promptEl.dataset.t = text; this.promptEl.innerHTML = `<kbd>Space</kbd>${text}`; }
    const w = this.promptEl.offsetWidth / 2 + 10;
    this.promptEl.style.left = `${Math.max(w, Math.min(innerWidth - w, x))}px`; this.promptEl.style.top = `${Math.max(90, y)}px`;
  }
  /** Label of the round button shown on touch screens. */
  button(t: string | null) { this.act.classList.toggle('on', !!t); if (t && this.act.textContent !== t) this.act.textContent = t; }
  arrow(p: { x: number; y: number; a: number } | null) {
    if (!p) { this.arrowEl?.remove(); this.arrowEl = undefined; return; }
    if (!this.arrowEl) { this.arrowEl = document.createElement('div'); this.arrowEl.className = 'arrow'; this.arrowEl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l8 18-8-4.500L4 20z"/></svg>'; this.hud.append(this.arrowEl); }
    this.arrowEl.style.cssText = `left:${p.x}px;top:${p.y}px;transform:rotate(${p.a}rad)`;
  }
  brief(title: string, sub: string) {
    clearTimeout(this.barkT); this.barkEl?.remove();
    const e = document.createElement('div'); e.className = 'brief'; e.innerHTML = `<h2>${title}</h2><p>${sub}</p>`;
    this.hud.append(e); setTimeout(() => e.remove(), 4700);
  }
  /** Clears the chapter title early, for players who move on before it fades. */
  endBrief() { this.hud.querySelector('.brief')?.remove(); }
  say(name: string, text: string): Promise<void> {
    this.endBrief();
    clearTimeout(this.barkT); this.barkEl?.remove(); this.prompt(null);
    this.boxEl?.remove();
    const b = (this.boxEl = document.createElement('div')); b.className = 'box'; b.setAttribute('role', 'status');
    b.innerHTML = `${name ? `<b>${name}</b>` : ''}<p></p><em>${document.body.classList.contains('touch') ? 'Tap' : 'Space'} to continue</em>`;
    this.hud.append(b); const p = $('p', b); let i = 0; this.full = false;
    const draw = () => { p.innerHTML = `${text.slice(0, i)}<s>${text.slice(i)}</s>`; if (i >= text.length) { this.full = true; b.classList.add('full'); clearInterval(this.typing); } };
    clearInterval(this.typing);
    this.typing = window.setInterval(() => { i += 2; draw(); }, 34); draw();
    return new Promise((res) => {
      this.nextFn = () => { if (!this.full) { i = text.length; draw(); return; } audio.sfx('tick'); this.nextFn = undefined; b.remove(); this.boxEl = undefined; res(); };
      b.onclick = () => this.nextFn?.();
    });
  }
  /** Ends whatever is being said right now. */
  cut() { this.full = true; this.nextFn?.(); }
  /** A small button for skipping a scene. Returns a function that removes it. */
  skip(fn: () => void) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn quiet skip'; b.textContent = 'Skip'; b.onclick = () => { b.remove(); audio.sfx('pick'); fn(); }; this.hud.append(b); return () => b.remove(); }
  get talking() { return !!this.nextFn; }
  next() { this.nextFn?.(); }
  bark(name: string, text: string, ms = 4200) {
    if (this.nextFn) return;
    clearTimeout(this.barkT); this.barkEl?.remove(); this.endBrief();
    const e = (this.barkEl = document.createElement('div')); e.className = 'bark'; e.innerHTML = `${name ? `<b>${name}:</b> ` : ''}${text}`;
    this.hud.append(e); this.barkT = window.setTimeout(() => e.remove(), ms);
  }
  verse(text: string, ref: string) { const e = document.createElement('div'); e.className = 'verse'; e.innerHTML = `<p>${text}</p><small>${ref}</small><em>${document.body.classList.contains('touch') ? 'Tap' : 'Press Space'} to continue</em>`; this.hud.append(e); return e; }
  count(t: string | null) { let e = $('.count', this.hud); if (!t) { e?.remove(); return; } if (!e) { e = document.createElement('div'); e.className = 'count'; this.hud.append(e); } if (e.textContent !== t) e.textContent = t; }
  skill(label: string, kind: SkillKind) {
    const e = document.createElement('div'); e.className = 'skill';
    e.innerHTML = `${label}<div>${kind === 'mash' ? '<i class="fill"></i>' : '<i class="zone"></i><i class="pin"></i>'}</div>`; this.hud.append(e);
    return { el: e, fill: $('.fill', e), zone: $('.zone', e), pin: $('.pin', e) };
  }

  /* ---- full pages ---- */
  private show(html: string) { this.screen.innerHTML = html; const f = $('[data-first]', this.screen) ?? $('button:not(:disabled)', this.screen); f?.focus({ preventScroll: true }); return this.screen; }
  close() { this.screen.innerHTML = ''; ($('#game') as HTMLElement).focus?.(); }
  private on(sel: string, fn: (e: HTMLElement) => void) { this.screen.querySelectorAll<HTMLElement>(sel).forEach((b) => (b.onclick = () => { audio.unlock(); audio.sfx('pick'); fn(b); })); }

  title(go: { play(): void; chapters(): void }) {
    const started = save.chapter('road').done, next = CHAPTERS.find((c) => save.unlocked(c.id) && !save.chapter(c.id).done);
    this.show(`<div class="title"><h1>The Nativity Adventure</h1><p>The first Christmas, told by the people who were there.</p>
      <div class="row"><button class="btn" data-first id="play">${started && next ? `Continue: ${next.title}` : started ? 'Play again' : 'Begin the journey'}</button><button class="btn quiet" id="chs">Chapters</button><button class="btn quiet" id="scr">Scrolls</button><button class="btn quiet" id="set">Settings</button></div>${__V1__ ? '<nav class="versions" aria-label="Game version"><a href="./v1/index.html">Version 1</a><span aria-current="page">Version 2</span></nav>' : ''}${FULL}</div>`); this.fullIcon();
    this.on('#play', () => go.play()); this.on('#chs', () => go.chapters());
    this.on('#scr', () => this.journal(() => this.title(go))); this.on('#set', () => this.settings(() => this.title(go)));
  }
  chapters(pick: (id: ChapterId) => void, back: () => void) {
    this.show(`<div class="chapters"><header><h2>Choose a chapter</h2><button class="btn quiet" id="back">Back</button></header><div class="cards">${CHAPTERS.map((c) => {
      const open = save.unlocked(c.id), prev = CHAPTERS[CHAPTERS.indexOf(c) - 1];
      return `<button class="card" data-id="${c.id}" ${open ? '' : 'disabled'} style="background-image:url(${this.thumbs[c.id] ?? ''})"><h3>${c.title}</h3><p>${open ? c.blurb : `Finish “${prev?.title}” first`}</p><div class="stars" role="img" aria-label="${save.stars(c.id)} of 3 stars">${stars(save.stars(c.id))}</div></button>`;
    }).join('')}</div></div>`);
    this.on('.card', (b) => pick(b.dataset.id as ChapterId)); this.on('#back', back);
  }
  scroll(s: Scroll): Promise<void> {
    return new Promise((res) => {
      this.show(`<div class="modal"><div class="page"><p class="quote">${s.ref.startsWith('Did') ? s.text : `“${s.text}”`}</p><p class="ref">${s.ref}</p><p>${s.note}</p><div class="row"><button class="btn">Keep this scroll</button></div></div></div>`);
      this.on('.btn', () => { this.close(); res(); });
    });
  }
  journal(back: () => void) {
    this.show(`<div class="modal"><div class="page"><h2>Your scrolls</h2><div class="scrolls">${CHAPTERS.filter((c) => c.scrolls.length).map((c) => `<section><h3>${c.title}</h3>${c.scrolls.map((s, i) => save.chapter(c.id).scrolls.includes(i) ? `<p class="quote" style="font-size:21px">${s.text}</p><p class="ref">${s.ref}</p>` : `<p class="none">A scroll still waiting to be found</p>`).join('')}</section>`).join('')}</div><div class="row"><button class="btn" data-first>Close</button></div></div></div>`);
    this.on('.btn', back);
  }
  settings(back: () => void) {
    const d = save.data;
    this.show(`<div class="modal"><div class="page"><h2>Settings</h2>
      <label>Music<input type="range" id="mu" min="0" max="1" step=".05" value="${d.music}"></label><label>Sounds<input type="range" id="fx" min="0" max="1" step=".05" value="${d.sfx}"></label>
      <label>Gentle camera<input type="checkbox" id="calm" ${d.calm ? 'checked' : ''}></label><label>Open every chapter<input type="checkbox" id="all" ${d.unlockAll ? 'checked' : ''}></label>
      <div class="row"><button class="btn" data-first id="ok">Done</button><button class="btn quiet" id="rs">Erase progress</button></div></div></div>`);
    const wire = (id: string, fn: (i: HTMLInputElement) => void) => { const i = $<HTMLInputElement>(id, this.screen); i.oninput = () => { fn(i); save.write(); audio.volumes(); }; };
    wire('#mu', (i) => (d.music = +i.value)); wire('#fx', (i) => (d.sfx = +i.value)); wire('#calm', (i) => (d.calm = i.checked)); wire('#all', (i) => (d.unlockAll = i.checked));
    this.on('#ok', back);
    let sure = false;
    this.on('#rs', (b) => { if (sure) { save.reset(); b.textContent = 'Progress erased'; } else { sure = true; b.textContent = 'Tap again to erase'; } });
  }
  pause(go: { resume(): void; restart(): void; leave(): void }) {
    this.show(`<div class="modal"><div class="page"><h2>Resting a while</h2><p>${document.body.classList.contains('touch') ? 'Drag on the left to move. Tap the round button to act. Drag on the right to look around.' : `Move with WASD or the arrow keys. Press Space to act. Drag with the mouse to look around.${document.body.classList.contains('can-full') ? ' Press F for full screen.' : ''}`}</p>
      <div class="row"><button class="btn" data-first id="go">Keep going</button><button class="btn quiet" id="re">Restart chapter</button><button class="btn quiet" id="st">Settings</button><button class="btn quiet" id="lv">Leave</button></div></div></div>`);
    this.on('#go', go.resume); this.on('#re', go.restart); this.on('#lv', go.leave); this.on('#st', () => this.settings(() => this.pause(go)));
  }
  async quiz(qs: Question[]): Promise<number> {
    let right = 0;
    for (const [n, q] of qs.entries()) {
      await new Promise<void>((res) => {
        this.show(`<div class="modal"><div class="page"><p class="ref" style="margin-top:0">Question ${n + 1} of ${qs.length}</p><h2>${q.q}</h2><div class="opts">${q.options.map((o, i) => `<button data-i="${i}">${o}</button>`).join('')}</div><p class="why" role="status"></p><div class="row" style="margin-top:6px;visibility:hidden"><button class="btn">${n < qs.length - 1 ? 'Next question' : 'Finish chapter'}</button></div></div></div>`);
        let first = true;
        const bs = [...this.screen.querySelectorAll<HTMLButtonElement>('.opts button')], why = $('.why', this.screen);
        bs.forEach((b, i) => (b.onclick = () => {
          if (i === q.answer) {
            if (first) right++;
            audio.sfx('win'); b.classList.add('yes'); bs.forEach((x) => { x.disabled = true; if (x !== b) x.classList.add('no'); });
            why.textContent = q.why; const r = $('.row', this.screen); r.style.visibility = ''; const nx = $<HTMLButtonElement>('.btn', r); nx.focus(); nx.onclick = () => { audio.sfx('pick'); res(); };
          } else { first = false; audio.sfx('soft'); b.classList.add('no'); b.disabled = true; why.textContent = 'Not quite. Have another try.'; }
        }));
      });
    }
    this.close(); return right;
  }
  results(id: ChapterId, right: number, go: { next(): void; again(): void; menu(): void }) {
    const c = chapter(id), s = save.chapter(id), n = CHAPTERS[CHAPTERS.indexOf(c) + 1];
    audio.sfx('win');
    this.show(`<div class="modal"><div class="page"><div class="big" role="img" aria-label="${save.stars(id)} of 3 stars">${stars(save.stars(id))}</div><h2 style="text-align:center">${c.title}</h2>
      <ul class="list"><li><span>Chapter finished</span><span>Yes</span></li><li><span>Scrolls found</span><span>${s.scrolls.length} of 3</span></li><li><span>Right first time</span><span>${right} of 3</span></li></ul>
      <div class="row"><button class="btn" data-first id="nx">${n ? `Next: ${n.title}` : 'Chapters'}</button><button class="btn quiet" id="ag">Play again</button><button class="btn quiet" id="mn">Chapters</button></div></div></div>`);
    this.on('#nx', n ? go.next : go.menu); this.on('#ag', go.again); this.on('#mn', go.menu);
  }
  keepsake(make: (from: string) => string, done: () => void) {
    this.show(`<div class="modal"><div class="page keep"><img alt="Your Christmas card"><label style="display:block"><span style="display:block;margin-bottom:6px">Sign your card</span><input type="text" id="from" maxlength="40" placeholder="With love from…"></label>
      <div class="row"><a class="btn" id="dl" download="nativity-card.jpg" style="text-decoration:none;font-weight:700">Save card</a><button class="btn quiet" id="fin">Finish</button></div><p style="margin-top:12px"><small>If saving is blocked, press and hold or right-click the picture.</small></p></div></div>`);
    const img = $<HTMLImageElement>('img', this.screen), dl = $<HTMLAnchorElement>('#dl', this.screen), i = $<HTMLInputElement>('#from', this.screen);
    const draw = () => { img.src = dl.href = make(i.value.trim()); }; draw(); i.oninput = draw;
    this.on('#fin', done);
  }
}
declare const __V1__: boolean;
export const ui = new UI();
