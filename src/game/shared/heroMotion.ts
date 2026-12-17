import Phaser from 'phaser';

/**
 * Natural hero locomotion shared by Arena + Expedition.
 *
 * - Feet stay planted: the run cycle's playback speed follows real ground speed
 *   (one footfall per HERO_STRIDE_PX), so a half-tilted stick walks instead of moonwalking.
 * - Body rises on the passing pose and drops on each footfall (a vertical bounce),
 *   replacing the old side-to-side rotation wobble and rubbery squash.
 * - Side runs lean slightly into the direction of travel.
 */
/** On-screen hero scale (v0.9.1: +20% over the old 0.41 so Gabriel reads clearly on phones). */
export const HERO_SCALE = 0.49;
/** Multiplier for hero-relative offsets that were tuned at the old 0.41 scale. */
export const HERO_K = HERO_SCALE / 0.41;
export const HERO_STRIDE_PX = 43 * HERO_K;
const STEPS_PER_CYCLE = 2;
const BOUNCE_PX = 3.2;
const LEAN_RAD = 0.07;

export interface HeroRunPose {
  /** World-px the sprite should be raised this frame (0 at footfall, 1 * BOUNCE_PX mid-stride). */
  liftPx: number;
  /** Lean rotation in radians (signed by facing). */
  rotation: number;
  /** Multiplier for scaleY (tiny compression on footfall). */
  scaleY: number;
  /** Multiplier for scaleX. */
  scaleX: number;
}

const IDLE_POSE: HeroRunPose = { liftPx: 0, rotation: 0, scaleX: 1, scaleY: 1 };

/** 0..1 position inside the current looping animation, smoothed between frames. */
function cycleProgress(sprite: Phaser.GameObjects.Sprite): number {
  const st = sprite.anims;
  const anim = st.currentAnim;
  const frame = st.currentFrame;
  if (!anim || !frame || anim.frames.length === 0) return 0;
  const n = anim.frames.length;
  const within = st.nextTick > 0 ? Phaser.Math.Clamp(st.accumulator / st.nextTick, 0, 1) : 0;
  return ((frame.index - 1 + within) / n) % 1;
}

/**
 * Call every frame after the hero animation was chosen.
 * `running` = actually moving on foot (not dashing/climbing).
 * `side` = playing the side-view cycle (lean only applies sideways).
 */
export function updateHeroRunPose(
  sprite: Phaser.GameObjects.Sprite,
  speed: number,
  running: boolean,
  side: boolean,
  idleTimeSec: number,
): HeroRunPose {
  const st = sprite.anims;
  if (!running) {
    st.timeScale = 1;
    // Gentle breathing while idle
    const breathe = Math.sin(idleTimeSec * 2.6) * 0.012;
    return { ...IDLE_POSE, scaleY: 1 + breathe, scaleX: 1 - breathe * 0.5 };
  }

  const anim = st.currentAnim;
  if (anim && anim.frameRate > 0 && anim.frames.length > 0) {
    const cyclesPerSecAtRate = anim.frameRate / anim.frames.length;
    const wantedCyclesPerSec = speed / (HERO_STRIDE_PX * STEPS_PER_CYCLE);
    st.timeScale = Phaser.Math.Clamp(wantedCyclesPerSec / cyclesPerSecAtRate, 0.45, 1.8);
  }

  // Contact poses sit at 0 and 0.5 of the cycle; passing poses at 0.25 / 0.75.
  const lift = Math.abs(Math.sin(cycleProgress(sprite) * Math.PI * 2));
  const effort = Phaser.Math.Clamp(speed / 200, 0, 1);
  const facing = sprite.flipX ? -1 : 1;
  return {
    liftPx: lift * BOUNCE_PX * effort,
    rotation: side ? facing * LEAN_RAD * effort : 0,
    scaleY: 1 - (1 - lift) * 0.022 * effort,
    scaleX: 1 + (1 - lift) * 0.012 * effort,
  };
}
