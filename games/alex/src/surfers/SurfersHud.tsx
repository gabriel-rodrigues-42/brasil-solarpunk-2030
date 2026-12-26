import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Disc3,
  Magnet,
  Pause,
  Shield as ShieldIcon,
  Target,
  Zap,
} from 'lucide-react';
import { unlock } from '../audio';
import type { Game } from '../engine';
import type { SurfersRun } from './surfersEngine';

type GestureKind = 'left' | 'right' | 'up' | 'down' | 'throw';
type GestureCue = { id: number; kind: GestureKind; x: number; y: number };

interface GestureTrack {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startTime: number;
  swiped: boolean;
  lastSwipeAt: number;
}

export interface SurfersHudProps {
  g: Game;
}

const SWIPE_THRESHOLD_PX = 16;
const SWIPE_CHAIN_COOLDOWN_MS = 105;
const TAP_MAX_DURATION_MS = 280;

function createGestureTrack(id: number, x: number, y: number): GestureTrack {
  return {
    id,
    x,
    y,
    startX: x,
    startY: y,
    startTime: performance.now(),
    swiped: false,
    lastSwipeAt: 0,
  };
}

function renderCueIcon(kind: GestureKind): ReactNode {
  switch (kind) {
    case 'left':
      return <ChevronLeft size={28} />;
    case 'right':
      return <ChevronRight size={28} />;
    case 'up':
      return <ChevronUp size={28} />;
    case 'down':
      return <ChevronDown size={28} />;
    case 'throw':
      return <Target size={28} />;
  }
}

function buttonTapProps(fn: () => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      unlock();
      fn();
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) {
        unlock();
        fn();
      }
    },
  };
}

function dispatchSwipe(
  run: SurfersRun,
  track: GestureTrack,
  cx: number,
  cy: number,
  onCue: (kind: GestureKind, x: number, y: number) => void,
): void {
  const dx = cx - track.x;
  const dy = cy - track.y;
  if (Math.hypot(dx, dy) < SWIPE_THRESHOLD_PX) return;

  const now = performance.now();
  if (track.swiped && now - track.lastSwipeAt < SWIPE_CHAIN_COOLDOWN_MS) return;

  track.swiped = true;
  track.lastSwipeAt = now;
  track.x = cx;
  track.y = cy;

  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) {
      run.moveLeft();
      onCue('left', cx, cy);
    } else {
      run.moveRight();
      onCue('right', cx, cy);
    }
    return;
  }

  if (dy < 0) {
    run.jump();
    onCue('up', cx, cy);
  } else {
    run.roll();
    onCue('down', cx, cy);
  }
}

function finishTapGesture(
  run: SurfersRun,
  track: GestureTrack,
  cx: number,
  cy: number,
  onCue: (kind: GestureKind, x: number, y: number) => void,
): void {
  const moved = Math.hypot(cx - track.startX, cy - track.startY);
  const elapsed = performance.now() - track.startTime;
  if (!track.swiped && moved < SWIPE_THRESHOLD_PX && elapsed < TAP_MAX_DURATION_MS) {
    run.throwItem();
    onCue('throw', cx, cy);
  }
}

export function SurfersHud({ g }: SurfersHudProps) {
  const run = g.surfers;
  const hudRef = useRef<HTMLDivElement | null>(null);
  const cueIdRef = useRef(1);
  const cueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [cue, setCue] = useState<GestureCue | null>(null);

  function flashCue(kind: GestureKind, x: number, y: number): void {
    setCue({ id: cueIdRef.current++, kind, x, y });
    if (cueTimerRef.current) clearTimeout(cueTimerRef.current);
    cueTimerRef.current = setTimeout(() => setCue(null), 240);
  }

  useEffect(() => {
    const el = hudRef.current;
    if (!el || !run) return;

    let activeTouch: GestureTrack | null = null;
    let activePointer: GestureTrack | null = null;

    function onTouchStart(e: TouchEvent): void {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      e.preventDefault();
      unlock();
      if (activeTouch) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      activeTouch = createGestureTrack(touch.identifier, touch.clientX, touch.clientY);
    }

    function onTouchMove(e: TouchEvent): void {
      if (!activeTouch) return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeTouch.id) {
          dispatchSwipe(run!, activeTouch, touch.clientX, touch.clientY, flashCue);
          return;
        }
      }
    }

    function onTouchEnd(e: TouchEvent): void {
      if (!activeTouch) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeTouch.id) {
          finishTapGesture(run!, activeTouch, touch.clientX, touch.clientY, flashCue);
          activeTouch = null;
          return;
        }
      }
    }

    function onTouchCancel(): void {
      activeTouch = null;
    }

    function onPointerDown(e: globalThis.PointerEvent): void {
      if (e.pointerType === 'touch') return;
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      e.preventDefault();
      unlock();
      try {
        el!.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events may skip capture */
      }
      activePointer = createGestureTrack(e.pointerId, e.clientX, e.clientY);
    }

    function onPointerMove(e: globalThis.PointerEvent): void {
      if (!activePointer || e.pointerId !== activePointer.id) return;
      dispatchSwipe(run!, activePointer, e.clientX, e.clientY, flashCue);
    }

    function onPointerUp(e: globalThis.PointerEvent): void {
      if (!activePointer || e.pointerId !== activePointer.id) return;
      finishTapGesture(run!, activePointer, e.clientX, e.clientY, flashCue);
      activePointer = null;
    }

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      if (cueTimerRef.current) clearTimeout(cueTimerRef.current);
    };
  }, [run]);

  if (!run) return null;

  const canThrow = run.ammo > 0;
  const targetLocked = canThrow && run.hasBarricadeAhead;
  const highSpeed = run.speed >= 22 || run.boardTimer > 0;
  const dangerChase = run.stumbled && run.chaserTimer > 0;

  const hudClasses = ['hud', 'surfersHud'];
  if (highSpeed) hudClasses.push('fast');
  if (dangerChase) hudClasses.push('chased');

  const throwClasses = ['surfersThrowBtn'];
  if (targetLocked) throwClasses.push('locked');
  if (!canThrow) throwClasses.push('empty');

  const hasActivePower = run.magnetTimer > 0 || run.boardTimer > 0 || run.springTimer > 0;

  return (
    <div ref={hudRef} className={hudClasses.join(' ')}>
      <div className="top">
        <div className="readout surfersReadout">
          <small>
            SURFERS • {run.map.name.toUpperCase()}
            {run.multiplier > 1 ? ` • ×${run.multiplier}` : ''}
          </small>
          <strong>
            {Math.floor(run.score).toLocaleString('pt-BR')} pts · {Math.floor(run.distance)}m
          </strong>
        </div>
        <div className="tools">
          <span className="thread" aria-label="Novelos coletados">
            <Disc3 />
            {run.yarn}
          </span>
          <button className="round" aria-label="Pausar" {...buttonTapProps(() => g.close())}>
            <Pause fill="currentColor" />
          </button>
        </div>
      </div>

      {hasActivePower && (
        <div className="surfersPowers" aria-live="off">
          {run.magnetTimer > 0 && (
            <span className="powerPill magnet">
              <Magnet size={14} /> Ímã {Math.ceil(run.magnetTimer)}s
            </span>
          )}
          {run.boardTimer > 0 && (
            <span className="powerPill board">
              <ShieldIcon size={14} /> Tábua {Math.ceil(run.boardTimer)}s
            </span>
          )}
          {run.springTimer > 0 && (
            <span className="powerPill spring">
              <Zap size={14} /> Mola ×2 {Math.ceil(run.springTimer)}s
            </span>
          )}
        </div>
      )}

      {run.callout && (
        <div className="objective surfersCallout" style={{ borderColor: run.callout.color }} aria-live="polite">
          {run.callout.text}
        </div>
      )}

      {!run.hadInput && run.time < 3.6 && (
        <div className="surfersMiniHint" aria-live="off">
          Deslize ←→↑↓ · Toque = arremessar
        </div>
      )}

      {cue && (
        <div
          key={cue.id}
          className={`gestureCue ${cue.kind}`}
          style={{ left: cue.x, top: cue.y }}
          aria-hidden="true"
        >
          {renderCueIcon(cue.kind)}
        </div>
      )}

      <div className="surfersThrowWrap">
        <button
          className={throwClasses.join(' ')}
          aria-label="Arremessar"
          {...buttonTapProps(() => {
            run.throwItem();
            flashCue('throw', window.innerWidth - 62, window.innerHeight - 66);
          })}
        >
          <Target size={22} />
          <span>Arremessar</span>
          <b className="ammoBadge">{run.ammo}</b>
          <kbd>J</kbd>
        </button>
      </div>
    </div>
  );
}
