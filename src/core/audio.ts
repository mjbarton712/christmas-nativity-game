import { save } from './save';

/* All music and sound is synthesised here, so there are no audio files to load.
   The tunes are traditional carols in the public domain. */

type Note = [string | null, number];
interface Song { bpm: number; notes: Note[]; chords: [string[], number][]; voice: 'harp' | 'choir' | 'flute' | 'bells' }

const N = (s: string): Note[] =>
  s.trim().split(/\s+/).map((t) => {
    const [p, d] = t.split(':');
    return [p === '-' ? null : p, +(d ?? 1)];
  });
const C = (s: string): [string[], number][] =>
  s.trim().split(/\s+/).map((t) => {
    const [name, d] = t.split(':');
    return [CHORDS[name], +d];
  });
const CHORDS: Record<string, string[]> = {
  C: ['C3', 'G3', 'E4'], F: ['F2', 'C3', 'A3'], G: ['G2', 'D3', 'B3'], G7: ['G2', 'F3', 'B3'],
  Em: ['E3', 'B3', 'G3'], Am: ['A2', 'E3', 'C4'], D: ['D3', 'A3', 'F#3'], B: ['B2', 'F#3', 'D#4'],
  Bm: ['B2', 'F#3', 'D4'], Bb: ['Bb2', 'F3', 'D4'], C7: ['C3', 'Bb3', 'E4'], Dm: ['D3', 'A3', 'F3'], A: ['A2', 'E3', 'C#4'],
};

const emmA = 'E4 G4 B4 B4 B4 A4:.5 C5:.5 B4 A4 G4:3';
const greenA = 'E4 G4:2 A4 B4:1.5 C5:.5 B4 A4:2 F#4 D4:1.5 E4:.5 F#4 G4:2 E4 E4:1.5 D#4:.5 E4 F#4:2 D#4 B3:2';
const greenEnd = 'E4 G4:2 A4 B4:1.5 C5:.5 B4 A4:2 F#4 D4:1.5 E4:.5 F#4 G4:1.5 F#4:.5 E4 D#4:1.5 C#4:.5 D#4 E4:3 E4:3';
const greenB = 'D5:3 D5:1.5 C#5:.5 B4 A4:2 F#4 D4:1.5 E4:.5 F#4';
const kingsA = 'B4:2 A4 G4:2 E4 F#4 G4 F#4 E4:3';
const angelA = 'A4 A4 A4 C5 C5:1.5 Bb4:.5 A4:2 A4 G4 A4 C5 A4:1.5 G4:.5 F4:2';
export const GLORIA = 'C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5 Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5 A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5 G4:1.5 C4:.5 C4:2 F4 G4 A4 Bb4';

const noelA = 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5 B4 A4 G4:2 A4:.5 B4:.5 C5 B4 A4 G4 A4 B4 C5 G4 F4 E4:2';
const awayA = 'C5 C5:1.5 Bb4:.5 A4 A4:1.5 G4:.5 F4 F4 E4 D4 C4:2';

const SONGS: Record<string, Song> = {
  /** Joy to the World, as a slow music box for the title. */
  joy: {
    bpm: 96, voice: 'bells',
    notes: N(`D5:2 C#5:1.5 B4:.5 A4:3 G4 F#4:2 E4:2 D4:3 A4 B4:3 B4 C#5:3 C#5 D5:3 D5
      D5 C#5 B4 A4 A4:1.5 G4:.5 F#4 D5 D5 C#5 B4 A4 A4:1.5 G4:.5 F#4 F#4 F#4 F#4 F#4 F#4:.5 G4:.5 A4:3 G4:.5 F#4:.5
      E4 E4 E4 E4:.5 F#4:.5 G4:3 F#4:.5 E4:.5 D4 D5:2 B4 A4:1.5 G4:.5 F#4 G4 F#4:2 E4:2 D4:4 -:4`),
    chords: C('D:7 G:1 D:2 A:2 D:4 G:4 A:4 D:28 A:8 D:10 A:2 D:8'),
  },
  /** Away in a Manger, for the birth. */
  away: {
    bpm: 80, voice: 'harp',
    notes: N(`${awayA} C4 C4:1.5 D4:.5 C4 C4 G4 E4 D4 C4 F4 A4:2 ${awayA} C4 Bb4:1.5 A4:.5 G4 A4 G4 F4 G4 D4 E4 F4:2 -:4`),
    chords: C('F:7 Bb:3 F:2 F:4 C7:5 F:3 F:7 Bb:3 F:3 C7:3 F:3 C7:3 F:6'),
  },
  /** The First Noel, on the shepherd's flute. */
  noel: {
    bpm: 92, voice: 'flute',
    notes: N(`${noelA} ${noelA} E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 C5:.5 B4:.5 A4:2 A4 G4:3 C5 B4 A4 G4 A4 B4 C5 G4 F4 E4:2 -:4`),
    chords: C('C:7 F:3 C:3 F:3 G:3 C:5 C:7 F:3 C:3 F:3 G:3 C:5 C:7 F:3 C:3 F:3 G:3 C:9'),
  },
  silent: {
    bpm: 84, voice: 'harp',
    notes: N(`G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3
      A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3
      D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5:1.5 G4:.5 E4 G4:1.5 F4:.5 D4 C4:6 -:6`),
    chords: C('C:12 G:6 C:6 F:6 C:6 F:6 C:6 G7:6 C:6 C:3 G7:3 C:6 C:6'),
  },
  emmanuel: {
    bpm: 82, voice: 'harp',
    notes: N(`${emmA} A4 B4 G4 E4 G4 A4:.5 F#4:.5 E4 D4 E4:3 A4 A4 E4 E4 F#4 G4:.5 F#4:.5 E4 D4:3 G4 A4 B4 B4 B4 A4:.5 C5:.5 B4 A4 G4:3
      D5:3 D5 B4:3 B4 B4 A4:.5 C5:.5 B4 A4 G4:2 A4 B4 G4 E4 G4 A4:.5 F#4:.5 E4 D4 E4:3 -:4`),
    chords: C('Em:5 Am:2 D:1 G:3 Am:2 Em:3 D:1 Bm:2 Em:3 Am:2 Em:4 Bm:1 D:3 Em:5 Am:2 D:1 G:3 D:4 G:4 G:1 Am:1 Em:1 D:1 G:2 Am:2 Em:3 D:1 Bm:2 Em:7'),
  },
  child: {
    bpm: 104, voice: 'harp',
    notes: N(`${greenA} ${greenEnd} ${greenB} G4:2 E4 E4:1.5 D#4:.5 E4 F#4:2 D#4 B3:3 ${greenB} G4:1.5 F#4:.5 E4 D#4:1.5 C#4:.5 D#4 E4:6 -:5`),
    chords: C('Em:7 D:6 Em:6 B:6 Em:6 D:6 Em:3 B:3 Em:6 G:6 D:6 Em:6 B:6 G:6 D:6 Em:3 B:3 Em:11'),
  },
  kings: {
    bpm: 168, voice: 'harp',
    notes: N(`${kingsA} ${kingsA} G4:2 G4 A4:2 A4 B4:2 B4 D5 C5 B4 A4 B4 A4 G4:2 F#4 E4:3
      F#4:6 G4:2 G4 G4:2 D4 G4:2 E4 G4:3 G4:2 G4 G4:2 D4 G4:2 E4 G4:3
      G4:2 G4 A4:2 B4 C5:2 B4 A4:2 B4 G4:2 G4 G4:2 D4 G4:2 E4 G4:3 -:6`),
    chords: C('Em:6 B:3 Em:3 Em:6 B:3 Em:3 G:3 D:3 Em:3 G:3 D:6 Em:3 D:6 G:6 C:3 G:3 G:6 C:3 G:3 G:3 D:3 C:3 D:3 G:6 C:3 G:9'),
  },
  gloria: {
    bpm: 108, voice: 'choir',
    notes: N(`${angelA} ${angelA} ${GLORIA} A4:2 G4:2 ${GLORIA} A4:3 G4 F4:4`),
    chords: C('F:4 C7:2 F:2 C:4 F:4 F:4 C7:2 F:2 C:4 F:4 F:4 Bb:4 F:4 C:4 F:4 F:2 C:2 F:4 Bb:4 F:4 C:4 F:4 F:3 C:1 F:4'),
  },
};

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const freq = (n: string) => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n)!;
  const s = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12 - 9;
  return 440 * 2 ** (s / 12);
};

class AudioEngine {
  ctx?: AudioContext;
  private music!: GainNode; private fx!: GainNode; private wet!: GainNode;
  private noiseBuf!: AudioBuffer;
  private song?: string; private wanted?: string;
  private timer = 0; private bus?: GainNode;
  private windGain?: GainNode;
  private wind0 = 0;

  /** Browsers only allow sound after a tap or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext());
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      comp.connect(c.destination);
      this.music = c.createGain(); this.fx = c.createGain(); this.wet = c.createGain();
      const conv = c.createConvolver();
      const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
      }
      conv.buffer = ir;
      this.wet.gain.value = 0.35;
      this.music.connect(comp); this.fx.connect(comp);
      this.music.connect(this.wet); this.fx.connect(this.wet);
      this.wet.connect(conv); conv.connect(comp);
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const n = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      this.volumes();
      this.startWind();
      if (this.wanted) this.play(this.wanted);
    } catch { this.ctx = undefined; }
  }

  volumes() {
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(save.data.music * 0.55, this.ctx.currentTime, 0.05);
    this.fx.gain.setTargetAtTime(save.data.sfx * 0.8, this.ctx.currentTime, 0.05);
  }

  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  play(name: string | undefined) {
    this.wanted = name;
    if (!this.ctx || this.song === name) return;
    const c = this.ctx;
    clearInterval(this.timer);
    if (this.bus) {
      // Fade the old song, then unplug it so nothing from it can carry on underneath.
      const old = this.bus; this.bus = undefined;
      old.gain.setValueAtTime(1, c.currentTime); old.gain.linearRampToValueAtTime(0, c.currentTime + 1);
      setTimeout(() => old.disconnect(), 1300);
    }
    this.song = name;
    if (!name) return;
    const s = SONGS[name], bus = (this.bus = c.createGain());
    bus.connect(this.music);
    const beat = 60 / s.bpm;
    let i = 0, j = 0, t = c.currentTime + 0.7, tc = t;
    const pump = () => {
      // If the tab slept, skip ahead rather than play a burst of old notes.
      if (t < c.currentTime - 1) { const lag = c.currentTime - Math.min(t, tc) + 0.2; t += lag; tc += lag; }
      while (Math.min(t, tc) < c.currentTime + 0.8) {
        if (t <= tc) {
          const [p, d] = s.notes[i % s.notes.length];
          if (p) {
            if (s.voice === 'choir') { this.choir(freq(p), t, d * beat, bus); this.harp(freq(p) * 2, t, d * beat, bus, 0.06); }
            else if (s.voice === 'flute') this.flute(freq(p) * 2, t, d * beat, bus);
            else if (s.voice === 'bells') this.bell(freq(p) * 2, t, bus);
            else this.harp(freq(p), t, d * beat, bus, 0.24);
          }
          t += d * beat; i++;
          if (i % s.notes.length === 0) t = tc = Math.max(t, tc);
          if (i % s.notes.length === 0) j = 0;
        } else {
          const [ch, d] = s.chords[j % s.chords.length];
          if (j >= s.chords.length) { tc = t; continue; }
          this.pad(ch, tc, d * beat, bus);
          for (let q = 0; q < d; q++) this.harp(freq(ch[q % ch.length]), tc + q * beat, beat * 2, bus, 0.055);
          tc += d * beat; j++;
        }
        if (j >= s.chords.length && tc <= t) tc = t + 0.001;
      }
    };
    pump();
    this.timer = window.setInterval(pump, 200);
  }

  private osc(type: OscillatorType, f: number, t: number, d: number, out: AudioNode, vol: number, atk = 0.005) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + d + 0.05);
    return o;
  }
  private harp(f: number, t: number, d: number, out: AudioNode, v: number) {
    const l = Math.max(1.1, d * 1.5);
    this.osc('triangle', f, t, l, out, v);
    this.osc('sine', f * 2.001, t, l * 0.6, out, v * 0.35);
    this.osc('sine', f * 3.01, t, l * 0.25, out, v * 0.14);
  }
  private bell(f: number, t: number, out: AudioNode) {
    this.osc('sine', f, t, 2.4, out, 0.15); this.osc('sine', f * 2.76, t, 0.9, out, 0.04); this.osc('sine', f * 5.4, t, 0.25, out, 0.02);
  }
  private flute(f: number, t: number, d: number, out: AudioNode) {
    const c = this.ctx!, g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), hold = Math.max(0.16, d - 0.06);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.07); g.gain.setValueAtTime(0.13, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + 0.16);
    lfo.frequency.value = 4.8; lg.gain.value = 7; lfo.connect(lg); lfo.start(t); lfo.stop(t + hold + 0.2);
    for (const [n, v] of [[1, 1], [2, 0.16], [3, 0.05]]) { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * n; og.gain.value = v; lg.connect(o.detune); o.connect(og).connect(g); o.start(t); o.stop(t + hold + 0.2); }
    g.connect(out);
  }
  private pad(ch: string[], t: number, d: number, out: AudioNode) {
    const c = this.ctx!, g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 620;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + Math.min(0.9, d / 2));
    g.gain.setValueAtTime(0.05, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.9);
    f.connect(g).connect(out);
    for (const n of ch) for (const det of [-5, 5]) {
      const o = c.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = freq(n); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + d + 1);
    }
  }
  private choir(f: number, t: number, d: number, out: AudioNode, v = 0.13) {
    const c = this.ctx!, g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.09);
    g.gain.setValueAtTime(v, t + Math.max(0.1, d - 0.05));
    g.gain.linearRampToValueAtTime(0, t + d + 0.28);
    // Vowel formants for a soft "ah".
    for (const [ff, q, a] of [[730, 7, 1], [1090, 9, 0.6], [2440, 10, 0.25]]) {
      const b = c.createBiquadFilter(), bg = c.createGain();
      b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; bg.gain.value = a;
      for (const [det, oct] of [[-9, 1], [7, 1], [0, 0.5]]) {
        const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = f * oct; o.detune.value = det;
        lfo.frequency.value = 5 + det * 0.05; lg.gain.value = 9;
        lfo.connect(lg).connect(o.detune);
        o.connect(b); o.start(t); lfo.start(t); o.stop(t + d + 0.3); lfo.stop(t + d + 0.3);
      }
      b.connect(bg).connect(g);
    }
    g.connect(out);
  }
  private hiss(t: number, d: number, f: number, q: number, v: number, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(b).connect(g).connect(this.fx);
    s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  private startWind() {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain();
    const g = (this.windGain = c.createGain());
    s.buffer = this.noiseBuf; s.loop = true;
    b.type = 'bandpass'; b.frequency.value = 340; b.Q.value = 1.1;
    lfo.frequency.value = 0.13; lg.gain.value = 170;
    lfo.connect(lg).connect(b.frequency);
    g.gain.value = this.wind0;
    s.connect(b).connect(g).connect(this.fx);
    s.start(); lfo.start();
  }
  wind(v: number) {
    this.wind0 = v;
    if (this.ctx) this.windGain?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.8);
  }

  note(n: string | number, v = 0.3, d = 1.6) {
    if (this.ctx) this.harp(typeof n === 'string' ? freq(n) : n, this.ctx.currentTime, d, this.fx, v);
  }
  sing(n: string, d = 0.9) { if (this.ctx) this.choir(freq(n), this.ctx.currentTime, d, this.fx, 0.22); }

  sfx(name: Sfx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.fx;
    switch (name) {
      case 'step': this.hiss(t, 0.09, 260 + Math.random() * 160, 0.9, 0.16, 'lowpass'); break;
      case 'hoof': this.osc('sine', 130, t, 0.09, o, 0.16).frequency.exponentialRampToValueAtTime(60, t + 0.08); this.hiss(t, 0.07, 500, 0.8, 0.1); break;
      case 'tick': this.osc('sine', 880, t, 0.09, o, 0.07); break;
      case 'pick': ['E5', 'B5', 'E6'].forEach((n, i) => this.harp(freq(n), t + i * 0.06, 0.7, o, 0.16)); break;
      case 'dust': this.osc('sine', 1300 + Math.random() * 500, t, 0.35, o, 0.07); break;
      case 'scroll': ['G4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.harp(freq(n), t + i * 0.09, 1.4, o, 0.17)); break;
      case 'win': ['C4', 'E4', 'G4', 'C5', 'E5', 'G5'].forEach((n, i) => this.harp(freq(n), t + i * 0.1, 2.2, o, 0.2)); break;
      case 'soft': ['A4', 'F4'].forEach((n, i) => this.harp(freq(n), t + i * 0.13, 0.9, o, 0.15)); break;
      case 'knock': [0, 0.2, 0.4].forEach((d) => { this.osc('sine', 170, t + d, 0.13, o, 0.5).frequency.exponentialRampToValueAtTime(80, t + d + 0.1); this.hiss(t + d, 0.05, 900, 1, 0.2); }); break;
      case 'thud': this.osc('sine', 120, t, 0.25, o, 0.5).frequency.exponentialRampToValueAtTime(45, t + 0.2); this.hiss(t, 0.18, 300, 0.7, 0.35, 'lowpass'); break;
      case 'splash': this.hiss(t, 0.5, 1500, 0.8, 0.18); break;
      case 'jump': this.osc('sine', 260, t, 0.25, o, 0.12).frequency.exponentialRampToValueAtTime(520, t + 0.2); break;
      case 'flute': ['D5', 'F#5', 'A5', 'F#5', 'D5'].forEach((n, i) => { this.osc('sine', freq(n), t + i * 0.16, 0.34, o, 0.16, 0.05); this.osc('triangle', freq(n), t + i * 0.16, 0.3, o, 0.04, 0.05); }); break;
      case 'baa': case 'lamb': {
        const c = this.ctx, src = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), g = c.createGain(), b = c.createBiquadFilter();
        const base = name === 'lamb' ? 520 : 250 + Math.random() * 110;
        src.type = 'sawtooth'; src.frequency.setValueAtTime(base, t); src.frequency.linearRampToValueAtTime(base * 0.86, t + 0.55);
        am.frequency.value = 11; ag.gain.value = 0.05;
        b.type = 'bandpass'; b.frequency.value = name === 'lamb' ? 1500 : 950; b.Q.value = 1.6;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.06); g.gain.linearRampToValueAtTime(0.0001, t + 0.62);
        am.connect(ag).connect(g.gain); src.connect(b).connect(g).connect(o);
        src.start(t); am.start(t); src.stop(t + 0.62); am.stop(t + 0.62);
        break;
      }
      case 'glow': ['C5', 'G5', 'D6', 'E6'].forEach((n, i) => this.osc('sine', freq(n), t + i * 0.12, 3, o, 0.09, 0.5)); break;
    }
  }
}
export type Sfx = 'step' | 'hoof' | 'tick' | 'pick' | 'dust' | 'scroll' | 'win' | 'soft' | 'knock' | 'thud' | 'splash' | 'jump' | 'flute' | 'baa' | 'lamb' | 'glow';
export const audio = new AudioEngine();
