import { Game, Role } from './engine';
import { unlock } from './audio';
function getGamepadMapping(panel: Game['panel'], playing: boolean): readonly string[] {
  if (panel === 'surfers') {
    return ['Space', 'Space', 'KeyJ', '', '', 'KeyJ', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  }
  if (playing) {
    return ['KeyE', 'Space', '', 'KeyQ', 'KeyQ', 'KeyR', 'Escape'];
  }
  return ['Enter', 'Escape', '', '', '', '', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
}

export class Input {
  keys = new Set<string>();
  x = 0;
  y = 0;
  hold = false;
  pad = false;
  prev: boolean[] = [];
  menu(step: number) {
    const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-menu] button:not(:disabled)')).filter(
      (b) => b.offsetWidth > 0,
    );
    if (!btns.length) return;
    const ix = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (!step) (btns[ix] || btns[0]).click();
    else btns[ix === -1 ? 0 : (ix + step + btns.length) % btns.length].focus();
  }
  constructor(public g: Game) {}
  action = (key: string) => {
    const g = this.g;
    if (key === 'Escape' || key === 'KeyP') {
      g.close();
      return;
    }
    if (g.panel === 'surfers' && g.surfers) {
      if (key === 'ArrowLeft' || key === 'KeyA') g.surfers.moveLeft();
      if (key === 'ArrowRight' || key === 'KeyD') g.surfers.moveRight();
      if (key === 'ArrowUp' || key === 'KeyW' || key === 'Space') g.surfers.jump();
      if (key === 'ArrowDown' || key === 'KeyS') g.surfers.roll();
      if (key === 'KeyJ' || key === 'KeyF' || key === 'Enter') g.surfers.throwItem();
      return;
    }
    if (!g.playing) {
      if (key === 'ArrowUp' || key === 'ArrowLeft') this.menu(-1);
      if (key === 'ArrowDown' || key === 'ArrowRight') this.menu(1);
      if (key === 'Enter') this.menu(0);
      return;
    }
    if (key === 'KeyQ') g.equip(((g.role + 1) % 3) as Role);
    if (['Digit1', 'Digit2', 'Digit3'].includes(key)) g.equip((Number(key.at(-1)) - 1) as Role);
    if (key === 'Space') g.jump();
    if (key === 'KeyJ') g.fire();
    if (key === 'KeyR') g.ultimate();
    if (key === 'KeyE' || key === 'Enter') g.use();
  };
  down = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Tab') return;
    if (!this.g.playing && document.activeElement?.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) return;
    if (['Space', 'Enter', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.pad = false;
    unlock();
    this.keys.add(e.code);
    this.action(e.code);
  };
  up = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  clear = () => {
    this.keys.clear();
    this.x = this.y = 0;
    this.hold = false;
  };
  blur = () => {
    this.clear();
    if (this.g.playing) this.g.open('pause');
    else if (this.g.panel === 'surfers') this.g.close();
  };
  sample() {
    const g = this.g;
    let pad: Gamepad | null | undefined;
    try {
      pad = navigator.getGamepads?.().find(Boolean);
    } catch {
      /* An embedded browser may block gamepad access. */
    }
    const b = (i: number) => !!pad?.buttons[i]?.pressed;
    const ax = (i: number) => (Math.abs(pad?.axes[i] ?? 0) > 0.24 ? pad!.axes[i] : 0);
    const state = [
      b(0),
      b(1),
      b(2),
      b(3),
      b(4),
      b(5),
      b(9),
      b(12) || ax(1) < -0.55,
      b(13) || ax(1) > 0.55,
      b(14) || ax(0) < -0.55,
      b(15) || ax(0) > 0.55,
    ];
    const buttons = getGamepadMapping(g.panel, g.playing);
    buttons.forEach((v, i) => {
      if (v && state[i] && !this.prev[i]) {
        this.pad = true;
        this.action(v);
      }
    });
    this.prev = state;
    if (!g.playing) {
      this.clear();
      return [0, 0];
    }
    if (this.hold || b(2) || this.keys.has('KeyJ')) g.fire();
    const pressed = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
    const dx =
      this.x + pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') + ax(0) + Number(b(15)) - Number(b(14));
    const dy =
      this.y + pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp') + ax(1) + Number(b(13)) - Number(b(12));
    return [0.848 * dx + 0.53 * dy, -0.53 * dx + 0.848 * dy];
  }
}
