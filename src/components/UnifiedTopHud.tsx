import type { MouseEvent, PointerEvent, ReactNode } from 'react';
import { Pause, Shield } from 'lucide-react';
import { assetUrl } from '../services/assetUrl';
import type { Lang } from '../i18n/translations';

const XP_CIRC = 2 * Math.PI * 29;
export const ICON_HEART_SRC = assetUrl('/assets/expedition/icons/icon_heart.webp');

/**
 * Fire on touch-down, not on click: iOS drops `click` while another finger is down, so DASH and the
 * skill bar never fired while the player held the joystick. Keyboard activation (Enter/Space) still
 * works through onClick, whose `detail` is 0 for keyboard presses.
 */
export function pressHandlers(action: () => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      action();
    },
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) action();
    },
  };
}

/**
 * Full-width gradient fill revealed by sliding an ink-colored cover with `transform`,
 * so HUD bars animate on the compositor instead of re-laying-out `width` every tick.
 */
export function MeterFill({
  pct,
  fillClass,
  durationClass,
}: {
  pct: number;
  fillClass: string;
  durationClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <>
      <div className={`h-full w-full ${fillClass}`} />
      <div
        className={`absolute inset-0 bg-[#0d261e] ${durationClass ? `transition-transform ${durationClass}` : ''}`}
        style={{ transform: `translateX(${clamped}%)` }}
      />
    </>
  );
}

/**
 * Unified circular Gabriel portrait with animated cyan XP progress ring, spinning glint,
 * bottom level pill, optional shield glow, and optional top-left badge (e.g. Revive token).
 */
export function HeroAvatarXpRing({
  level,
  xpPct,
  shielded = false,
  title,
  topLeftBadge,
}: {
  level: number;
  xpPct: number;
  shielded?: boolean;
  title?: string;
  topLeftBadge?: ReactNode;
}) {
  const clampedXp = Math.max(0, Math.min(100, xpPct));
  return (
    <div
      className="relative shrink-0 w-13 h-13 sm:w-16 sm:h-16 lg:w-[86px] lg:h-[86px] short-landscape:w-11 short-landscape:h-11"
      title={title}
    >
      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="29" stroke="#0d261e" strokeWidth="6" fill="none" />
        <circle
          cx="32"
          cy="32"
          r="29"
          stroke="url(#unifiedXpGrad)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={XP_CIRC}
          strokeDashoffset={XP_CIRC * (1 - clampedXp / 100)}
          className="transition-[stroke-dashoffset] duration-200"
        />
        <defs>
          <linearGradient id="unifiedXpGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a5f3fc" />
          </linearGradient>
        </defs>
      </svg>
      <span
        aria-hidden
        className="absolute inset-0 rounded-full animate-hud-spin hidden sm:block short-landscape:hidden"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg 330deg, rgba(255,255,255,0.75) 345deg, transparent 360deg)',
          WebkitMask:
            'radial-gradient(circle, transparent 62%, black 64%, black 70%, transparent 72%)',
          mask: 'radial-gradient(circle, transparent 62%, black 64%, black 70%, transparent 72%)',
        }}
      />
      <div
        className={`absolute inset-[6px] sm:inset-[7px] short-landscape:inset-[5px] rounded-full overflow-hidden bg-gradient-to-b from-emerald-200 to-emerald-500 border-2 ${
          shielded
            ? 'border-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
            : 'border-[#0d261e]'
        }`}
      >
        <img
          src={assetUrl('/assets/portraits/gabriel_coach.webp')}
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-top scale-110 translate-y-1"
        />
      </div>
      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md bg-[#0d261e] border-2 short-landscape:border border-sky-300 px-1.5 short-landscape:px-1 text-[10px] sm:text-xs short-landscape:text-[9px] font-black text-[#fde047] leading-tight tabular-nums">
        {level}
      </span>
      {topLeftBadge}
    </div>
  );
}

/**
 * Unified floating inked HP bar + header row + custom sub-stats row shared between Arena & Expedition.
 */
export function UnifiedHpCluster({
  hp,
  maxHp,
  shieldSec = 0,
  rightHeader,
  subRow,
  backdropClass = '',
}: {
  hp: number;
  maxHp: number;
  shieldSec?: number;
  rightHeader: ReactNode;
  subRow: ReactNode;
  backdropClass?: string;
}) {
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const shielded = shieldSec > 0.1;
  const hpFillClass =
    hpPct > 50
      ? 'bg-gradient-to-r from-emerald-400 to-lime-400'
      : hpPct > 25
        ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
        : 'bg-gradient-to-r from-rose-500 to-red-400';

  return (
    <div
      className={`flex-1 min-w-0 pt-0.5 short-landscape:pt-0 flex flex-col gap-1 short-landscape:gap-0.5 font-black tabular-nums text-white leading-none ${backdropClass} [text-shadow:0_2px_0_#0d261e,0_0_6px_rgba(13,38,30,0.92)]`}
    >
      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-xs sm:text-base lg:text-lg short-landscape:text-[10px]">
        <img
          src={ICON_HEART_SRC}
          alt=""
          className="w-3.5 h-3.5 sm:w-5 sm:h-5 short-landscape:w-3.5 short-landscape:h-3.5 object-contain shrink-0 drop-shadow-[0_1.5px_0_#0d261e]"
        />
        <span className="whitespace-nowrap shrink-0">
          {hp}/{maxHp}
        </span>
        <div className="ml-auto inline-flex items-center gap-1 sm:gap-1.5 min-w-0 truncate">
          {rightHeader}
        </div>
      </div>

      <div
        className={`relative w-full h-3.5 sm:h-4 lg:h-5 short-landscape:h-3 bg-[#0d261e] rounded-full overflow-hidden shadow-[0_2px_0_#0d261e] ${
          shielded
            ? 'border-[2px] border-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
            : 'border-[1.5px] border-[#0d261e]'
        }`}
      >
        <MeterFill pct={hpPct} fillClass={hpFillClass} durationClass="duration-150" />
        {shielded && (
          <span className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 rounded-full bg-[#0d261e]/92 border border-emerald-300 px-1.5 py-[1px] text-[8px] lg:text-[10px] font-black text-emerald-200 leading-none [text-shadow:none]">
            <Shield className="w-2 h-2 lg:w-2.5 lg:h-2.5 fill-emerald-300/40" />
            {Math.ceil(shieldSec)}s
          </span>
        )}
      </div>

      <div className="min-w-0 short-landscape:text-[10px]">{subRow}</div>
    </div>
  );
}

export function UnifiedPauseButton({
  lang,
  onPause,
  hasNewBadge = false,
}: {
  lang: Lang;
  onPause: () => void;
  hasNewBadge?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onPause}
      aria-label={lang === 'pt' ? 'Pausar' : 'Pause'}
      className="pointer-events-auto relative comic-btn-cream shrink-0 rounded-full w-11 h-11 min-w-[44px] min-h-[44px] short-landscape:w-10 short-landscape:h-10 short-landscape:min-w-[40px] short-landscape:min-h-[40px] flex items-center justify-center cursor-pointer"
    >
      <Pause className="w-4 h-4 lg:w-5 lg:h-5 text-[#0d261e] fill-[#0d261e]" />
      {hasNewBadge && (
        <span
          aria-label={lang === 'pt' ? 'Novo equipamento' : 'New gear'}
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#facc15] border-2 border-[#0d261e] shadow-[0_1px_0_#0d261e] animate-pulse"
        />
      )}
    </button>
  );
}
