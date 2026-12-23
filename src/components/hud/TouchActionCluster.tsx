import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Zap } from 'lucide-react';
import { pressHandlers } from '../UnifiedTopHud';
import { TOUCH_CLUSTER_ATTR } from '../../game/shared/input/hudPrefs';
import { GESTURE_MARGIN_PX, computeClusterLayout, type Pt } from './touchLayout';

export interface ClusterSlot {
  id: string;
  ariaLabel: string;
  /** Visual "ready" state (a locked slot still receives taps). */
  ready: boolean;
  /** comic-btn-* class used while ready. */
  readyClass: string;
  icon: ReactNode;
  /** Short word / cost pill inside the button. */
  label: ReactNode;
  onPress: () => void;
  /** If set and the slot is locked, a tap explains why instead of calling onPress. */
  lockedTip?: string | null;
  /** 0..1 cooldown remaining (dark clock sweep). */
  cooldownRatio?: number;
  cooldownText?: string | null;
  /** 0..1 "almost affordable" fill while locked. */
  progress?: number;
  corner?: string;
  gpKey?: string;
}

export interface ClusterDash {
  ariaLabel: string;
  label: string;
  /** 0..1 cooldown remaining. 0 = ready. */
  cooldownRatio: number;
  onPress: () => void;
  gpKey?: string;
}

/**
 * Mobile thumb-arc action cluster shared by Act I (Expedition) and Act II (Arena).
 * - Lives inside the safe area plus a gesture margin, so DASH is never in iOS's home-indicator /
 *   edge-swipe zones (taps there are delayed or eaten by the system).
 * - Every hit box is >= 48 px, round, non-overlapping, `touch-action: none`, and fires on pointerdown.
 * - DASH is never `disabled`: a tap during the last frames of cooldown still reaches the scene's
 *   input buffer instead of being swallowed by a disabled <button>.
 * - Mirrors for left-handed players, scales with --hud-scale, fades with --hud-opacity.
 */
export function TouchActionCluster({
  vw,
  vh,
  hand,
  scale,
  dash,
  arc,
  outer,
  extraOuter,
  gamepadActive = false,
}: {
  vw: number;
  vh: number;
  hand: 'right' | 'left';
  scale: number;
  dash: ClusterDash;
  arc: [ClusterSlot, ClusterSlot, ClusterSlot];
  outer: ClusterSlot;
  extraOuter?: ClusterSlot;
  gamepadActive?: boolean;
}) {
  const L = computeClusterLayout(vw, vh, scale, hand, Boolean(extraOuter));
  const side = hand === 'left' ? 'left' : 'right';
  const box: CSSProperties = {
    position: 'fixed',
    bottom: `calc(env(safe-area-inset-bottom, 0px) + ${GESTURE_MARGIN_PX}px)`,
    [side]: `calc(env(safe-area-inset-${side}, 0px) + ${GESTURE_MARGIN_PX}px)`,
    width: L.width,
    height: L.height,
    opacity: 'var(--hud-opacity, 1)',
  };
  const attrs = { [TOUCH_CLUSTER_ATTR]: hand };
  return (
    <div {...attrs} className="touch-cluster pointer-events-none z-30 select-none" style={box}>
      {arc.map((slot, i) => (
        <SlotButton
          key={slot.id}
          slot={slot}
          at={L.arc[i]}
          hit={L.skillHit}
          size={L.skillSize}
          hand={hand}
          gamepadActive={gamepadActive}
        />
      ))}
      <SlotButton
        slot={outer}
        at={L.outer}
        hit={L.skillHit}
        size={L.skillSize}
        hand={hand}
        gamepadActive={gamepadActive}
      />
      {extraOuter && (
        <SlotButton
          slot={extraOuter}
          at={L.extraOuter}
          hit={L.skillHit}
          size={L.skillSize}
          hand={hand}
          gamepadActive={gamepadActive}
        />
      )}
      <DashButton dash={dash} at={L.dash} hit={L.dashHit} size={L.dashSize} gamepadActive={gamepadActive} />
    </div>
  );
}

function hitStyle(at: Pt, hit: number): CSSProperties {
  return { left: at.x - hit / 2, top: at.y - hit / 2, width: hit, height: hit };
}

function GpBadge({ k }: { k: string }) {
  return (
    <kbd
      aria-hidden
      className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none inline-flex items-center justify-center min-w-[1.25rem] h-[18px] px-1 rounded-full bg-[#0d261e] text-[#fde047] border-[1.5px] border-[#facc15] font-display text-[9px] font-bold leading-none"
    >
      {k}
    </kbd>
  );
}

function SlotButton({
  slot,
  at,
  hit,
  size,
  hand,
  gamepadActive,
}: {
  slot: ClusterSlot;
  at: Pt;
  hit: number;
  size: number;
  hand: 'right' | 'left';
  gamepadActive: boolean;
}) {
  const [tip, setTip] = useState(false);
  useEffect(() => {
    if (!tip) return;
    const t = window.setTimeout(() => setTip(false), 1800);
    return () => window.clearTimeout(t);
  }, [tip]);
  const cd = Math.max(0, Math.min(1, slot.cooldownRatio ?? 0));
  const fill = Math.max(0, Math.min(1, slot.progress ?? 0));
  const locked = !slot.ready;
  const press = locked && slot.lockedTip ? () => setTip(true) : slot.onPress;
  const iconPx = Math.round(size * 0.54);
  const labelPx = Math.max(8.5, Math.round(size * 0.175));
  return (
    <button
      type="button"
      data-touch-slot={slot.id}
      {...pressHandlers(press)}
      aria-label={slot.ariaLabel}
      aria-disabled={locked}
      className="touch-hit pointer-events-auto absolute rounded-full flex items-center justify-center cursor-pointer"
      style={hitStyle(at, hit)}
    >
      <span
        className={`touch-face relative rounded-full flex flex-col items-center justify-center overflow-hidden ${
          slot.ready ? slot.readyClass : 'comic-btn-disabled'
        }`}
        style={{ width: size, height: size }}
      >
        {locked && fill > 0 && cd <= 0 && (
          <span
            aria-hidden
            className="absolute inset-0 bg-amber-300/45 origin-bottom pointer-events-none"
            style={{ transform: `scaleY(${fill})` }}
          />
        )}
        <span
          className="relative flex items-center justify-center"
          style={{ width: iconPx, height: iconPx, marginTop: -Math.round(size * 0.05) }}
        >
          {slot.icon}
        </span>
        {cd > 0 && (
          <>
            <span
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{ background: `conic-gradient(rgba(5,20,16,0.72) ${cd * 360}deg, transparent 0deg)` }}
            />
            {slot.cooldownText && (
              <span
                className="absolute inset-0 flex items-center justify-center font-black text-white tabular-nums pointer-events-none [text-shadow:0_1px_2px_#051410]"
                style={{ fontSize: Math.round(size * 0.26) }}
              >
                {slot.cooldownText}
              </span>
            )}
          </>
        )}
      </span>
      <span
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 z-10 pointer-events-none inline-flex items-center gap-0.5 rounded-full border px-1.5 py-[1.5px] font-black tabular-nums leading-none tracking-tight whitespace-nowrap shadow-[0_1.5px_0_#0d261e] ${
          slot.ready
            ? 'bg-[#0d261e] border-[#fde047]/60 text-[#fef08a]'
            : 'bg-[#0d261e]/92 border-[#0d261e] text-amber-200'
        }`}
        style={{ fontSize: labelPx }}
      >
        {slot.label}
      </span>
      {slot.corner && (
        <span className="absolute top-0 right-0 z-10 pointer-events-none rounded-full border border-[#fde047]/70 bg-[#0d261e] px-1 py-[1px] text-[9px] font-black text-[#fde047] leading-none tabular-nums">
          {slot.corner}
        </span>
      )}
      {gamepadActive && slot.gpKey && <GpBadge k={slot.gpKey} />}
      {tip && slot.lockedTip && (
        <span
          role="status"
          className={`absolute bottom-full mb-1 z-30 w-max max-w-[170px] rounded-lg border-2 border-[#0d261e] bg-[#fffaf0] px-2 py-1 text-[11px] font-black text-[#0d261e] text-center leading-tight shadow-[0_2px_0_#0d261e] animate-modal-pop pointer-events-none ${
            hand === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {slot.lockedTip}
        </span>
      )}
    </button>
  );
}

function DashButton({
  dash,
  at,
  hit,
  size,
  gamepadActive,
}: {
  dash: ClusterDash;
  at: Pt;
  hit: number;
  size: number;
  gamepadActive: boolean;
}) {
  const cd = Math.max(0, Math.min(1, dash.cooldownRatio));
  const ready = cd <= 0.01;
  const r = 26;
  const circ = 2 * Math.PI * r;
  return (
    <button
      type="button"
      data-touch-dash
      {...pressHandlers(dash.onPress)}
      aria-label={dash.ariaLabel}
      aria-disabled={!ready}
      className="touch-hit pointer-events-auto absolute rounded-full flex items-center justify-center cursor-pointer"
      style={hitStyle(at, hit)}
    >
      <span
        className={`touch-face relative rounded-full flex flex-col items-center justify-center font-display ${
          ready ? 'arcade-dash-gold' : 'comic-btn-disabled'
        }`}
        style={{ width: size, height: size }}
      >
        {!ready && (
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 60 60" aria-hidden>
            <circle cx="30" cy="30" r={r} stroke="rgba(13,38,30,0.16)" strokeWidth="4" fill="none" />
            <circle
              cx="30"
              cy="30"
              r={r}
              stroke="#059669"
              strokeWidth="4"
              fill="none"
              strokeDasharray={circ}
              strokeDashoffset={circ * cd}
              strokeLinecap="round"
            />
          </svg>
        )}
        <Zap
          className={ready ? 'fill-[#0d261e] text-[#0d261e]' : 'text-[#3a5449]'}
          style={{ width: Math.round(size * 0.32), height: Math.round(size * 0.32) }}
        />
        <span className="tracking-wider leading-none mt-0.5" style={{ fontSize: Math.max(9, Math.round(size * 0.15)) }}>
          {dash.label}
        </span>
      </span>
      {gamepadActive && dash.gpKey && <GpBadge k={dash.gpKey} />}
    </button>
  );
}
