import { clamp } from './math';

/** Keyboard, touch (floating stick + button) and gamepad behind one small interface. */
export class Input {
  x = 0; y = 0;
  orbit = 0;
  touch = matchMedia('(pointer: coarse)').matches;
  private keys = new Set<string>();
  private act = false; private back = false;
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private drag = { id: -1, x: 0 };
  private padAct = false; private padBack = false;
  private el: HTMLElement; private knob: HTMLElement;
  enabled = true;

  constructor(surface: HTMLElement) {
    this.el = document.getElementById('stick')!;
    this.knob = this.el.firstElementChild as HTMLElement;
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest?.('input,textarea')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !(e.target as HTMLElement).closest?.('button,.scrolls'))
        e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (['Space', 'Enter', 'KeyE'].includes(e.code) && !(e.target as HTMLElement).closest?.('button')) this.act = true;
      if (e.code === 'Escape') this.back = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touch = true;
      document.body.classList.toggle('touch', this.touch);
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.6 && this.stick.id < 0) {
        this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
        this.el.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:${this.enabled ? 1 : 0}`;
      } else if (this.drag.id < 0) this.drag = { id: e.pointerId, x: e.clientX };
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.id) {
        const dx = (e.clientX - this.stick.ox) / 48, dy = (e.clientY - this.stick.oy) / 48;
        const l = Math.max(1, Math.hypot(dx, dy));
        this.stick.x = dx / l; this.stick.y = dy / l;
        this.knob.style.transform = `translate(${this.stick.x * 34}px,${this.stick.y * 34}px)`;
      } else if (e.pointerId === this.drag.id) {
        this.orbit = clamp(this.orbit - (e.clientX - this.drag.x) * 0.005, -0.9, 0.9);
        this.drag.x = e.clientX;
      }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stick.id) {
        this.stick.id = -1; this.stick.x = this.stick.y = 0;
        this.el.style.opacity = '0'; this.knob.style.transform = '';
      }
      if (e.pointerId === this.drag.id) this.drag.id = -1;
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    const btn = document.getElementById('act')!;
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.act = true; });
  }

  press() { this.act = true; }

  poll(dt: number) {
    const k = this.keys, has = (...c: string[]) => +c.some((q) => k.has(q));
    let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + this.stick.x;
    let y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + this.stick.y;
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (pad) {
      if (Math.hypot(pad.axes[0], pad.axes[1]) > 0.2) { x += pad.axes[0]; y += pad.axes[1]; }
      const a = pad.buttons[0]?.pressed ?? false, b = pad.buttons[9]?.pressed ?? false;
      if (a && !this.padAct) this.act = true;
      if (b && !this.padBack) this.back = true;
      this.padAct = a; this.padBack = b;
    }
    const l = Math.max(1, Math.hypot(x, y));
    this.x = this.enabled ? x / l : 0;
    this.y = this.enabled ? y / l : 0;
    if (this.drag.id < 0) this.orbit *= Math.exp(-0.8 * dt * (Math.hypot(x, y) > 0.1 ? 1 : 0));
  }
  /** True once per press. Reading it uses it up. */
  action() { const a = this.act; this.act = false; return a; }
  escape() { const b = this.back; this.back = false; return b; }
  flush() { this.act = false; }
}
