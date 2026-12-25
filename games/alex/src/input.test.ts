import { describe, expect, it, vi, afterEach } from 'vitest';
import { Input } from './input';
import type { Game } from './engine';
afterEach(() => vi.unstubAllGlobals());
describe('standard gamepad', () => {
  it('maps left stick to screen axes, holds X, and reacts once per Y, B, RB, A and Start press', () => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
    const pad = { axes: [0.02, -1], buttons };
    vi.stubGlobal('navigator', { getGamepads: () => [null, pad] });
    const g = {
      playing: true,
      role: 0,
      equip: vi.fn(),
      jump: vi.fn(),
      ultimate: vi.fn(),
      use: vi.fn(),
      close: vi.fn(),
      fire: vi.fn(),
    };
    const input = new Input(g as unknown as Game);
    expect(input.sample()).toEqual([-0.53, -0.848]);
    pad.axes = [0, 0.03];
    for (const i of [0, 1, 2, 3, 5, 9]) buttons[i].pressed = true;
    expect(input.sample()).toEqual([0, 0]);
    input.sample();
    for (const fn of [g.equip, g.jump, g.ultimate, g.use, g.close]) expect(fn).toHaveBeenCalledTimes(1);
    expect(g.equip).toHaveBeenCalledWith(1);
    expect(g.fire).toHaveBeenCalledTimes(2);
  });
  it('opens the focused action, navigates, and releases controls when a panel opens', () => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
    vi.stubGlobal('navigator', { getGamepads: () => [{ buttons, axes: [0, 0] }] });
    const input = new Input({ playing: false } as Game);
    const menu = vi.spyOn(input, 'menu').mockImplementation(() => {});
    input.hold = true;
    input.x = 1;
    buttons[13].pressed = true;
    input.sample();
    buttons[0].pressed = true;
    input.sample();
    expect(menu.mock.calls).toEqual([[1], [0]]);
    expect(input.hold).toBe(false);
    expect(input.x).toBe(0);
  });
});
