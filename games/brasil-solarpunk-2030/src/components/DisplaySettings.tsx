import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Hand, MousePointerClick, RotateCcw, ScanSearch, SunDim } from 'lucide-react';
import type { PlayerProfile } from '../services/storage';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';

export type DisplayPrefs = Pick<PlayerProfile, 'worldZoom' | 'hudScale' | 'hudHand' | 'hudOpacity'>;

export const DISPLAY_PREFS_DEFAULT: DisplayPrefs = { worldZoom: 1, hudScale: 1, hudHand: 'right', hudOpacity: 1 };

interface DisplaySettingsProps {
  lang: Lang;
  prefs: DisplayPrefs;
  onChange: (patch: Partial<DisplayPrefs>) => void;
  /**
   * Live preview: true while a slider is held (and briefly after a keyboard / D-pad step), so the
   * host (Pause menu) can hide everything but this card and show the game + HUD behind it.
   */
  onPeekChange?: (peek: boolean) => void;
  compact?: boolean;
}

/**
 * Slider + peek styles. `.display-range` is a transparent 32 px-tall input (whole height is the touch
 * target) with a 28 px thumb; `[data-display-peek=true]` on a modal wrapper hides the modal except
 * this card (visibility can be re-enabled by a descendant).
 */
const STYLES = `
.display-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:32px;margin:0;background:transparent;cursor:pointer;}
.display-range:focus{outline:none;}
.display-range:focus-visible,.display-range.gp-focus{outline:3px solid #38bdf8;outline-offset:1px;border-radius:999px;}
.display-range::-webkit-slider-runnable-track{height:12px;border-radius:999px;border:2px solid #0d261e;background:var(--track);}
.display-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:28px;height:28px;margin-top:-10px;border-radius:999px;background:#fde047;border:3px solid #0d261e;box-shadow:0 2px 0 #0d261e;}
.display-range::-moz-range-track{height:8px;border-radius:999px;border:2px solid #0d261e;background:var(--track);}
.display-range::-moz-range-thumb{width:22px;height:22px;border-radius:999px;background:#fde047;border:3px solid #0d261e;box-shadow:0 2px 0 #0d261e;}
[data-display-peek="true"] > div{background-color:transparent !important;transition:background-color .12s;}
[data-display-peek="true"] [role="dialog"]{visibility:hidden;}
[data-display-peek="true"] [data-display-settings]{visibility:visible;}
`;

function trackStyle(value: number, min: number, max: number, fill: string) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return {
    '--track': `linear-gradient(90deg, ${fill} 0%, ${fill} ${pct}%, #e7d8b5 ${pct}%, #e7d8b5 100%)`,
  } as CSSProperties;
}

function PercentSlider({
  icon,
  label,
  value,
  min,
  max,
  fill,
  valueClass,
  onChange,
  onHoldStart,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  min: number;
  max: number;
  fill: string;
  valueClass: string;
  onChange: (pct: number) => void;
  onHoldStart: () => void;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs font-extrabold text-[#0d261e]">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        <span className={`tabular-nums text-[11px] font-black ${valueClass}`}>{value}%</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={5}
        value={value}
        aria-label={label}
        aria-valuetext={`${value}%`}
        onPointerDown={onHoldStart}
        onChange={(e) => onChange(Number(e.target.value))}
        style={trackStyle(value, min, max, fill)}
        className="display-range"
      />
    </label>
  );
}

/** Game size (world zoom), Button size (HUD scale), Hand and Button opacity — shared by the title Menu and the Pause menu. */
export function DisplaySettings({ lang, prefs, onChange, onPeekChange, compact = false }: DisplaySettingsProps) {
  const holdingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const peekRef = useRef(onPeekChange);
  // Only read from timers/pointer handlers, so syncing after commit is enough.
  useLayoutEffect(() => {
    peekRef.current = onPeekChange;
  });

  const clearTimer = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };
  const endPeekSoon = useCallback((ms: number) => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      peekRef.current?.(false);
    }, ms);
  }, []);

  const onHoldStart = useCallback(() => {
    if (!peekRef.current) return;
    holdingRef.current = true;
    clearTimer();
    peekRef.current(true);
    const end = () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      holdingRef.current = false;
      endPeekSoon(250);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }, [endPeekSoon]);

  /** Keyboard / D-pad steps: flash a short preview. */
  const pulsePeek = () => {
    if (!peekRef.current || holdingRef.current) return;
    peekRef.current(true);
    endPeekSoon(1100);
  };

  useEffect(
    () => () => {
      clearTimer();
      peekRef.current?.(false);
    },
    [],
  );

  const set = (patch: Partial<DisplayPrefs>) => {
    onChange(patch);
    pulsePeek();
  };

  const worldPct = Math.round(prefs.worldZoom * 100);
  const hudPct = Math.round(prefs.hudScale * 100);
  const opacityPct = Math.round(prefs.hudOpacity * 100);
  const isDefault =
    worldPct === 100 && hudPct === 100 && opacityPct === 100 && prefs.hudHand === DISPLAY_PREFS_DEFAULT.hudHand;
  const iconCls = 'w-3.5 h-3.5 shrink-0';

  return (
    <div
      data-display-settings
      className={`rounded-2xl border-2 border-[#0d261e] bg-[#fffdf7] ${
        compact ? 'px-2.5 py-2 space-y-1.5' : 'px-3 py-2.5 space-y-2 shadow-[0_3px_0_#0d261e]'
      }`}
    >
      <style>{STYLES}</style>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
          {tText(UI_STRINGS.displaySettings, lang)}
        </span>
        <button
          type="button"
          onClick={() => set({ ...DISPLAY_PREFS_DEFAULT })}
          disabled={isDefault}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-black text-sky-800 underline underline-offset-2 cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-default"
        >
          <RotateCcw className="w-3 h-3" aria-hidden />
          {tText(UI_STRINGS.displayReset, lang)}
        </button>
      </div>

      <PercentSlider
        icon={<ScanSearch className={`${iconCls} text-emerald-700`} aria-hidden />}
        label={tText(UI_STRINGS.displayGameSize, lang)}
        value={worldPct}
        min={80}
        max={140}
        fill="#10b981"
        valueClass="text-emerald-800"
        onChange={(v) => set({ worldZoom: v / 100 })}
        onHoldStart={onHoldStart}
      />
      <PercentSlider
        icon={<MousePointerClick className={`${iconCls} text-amber-700`} aria-hidden />}
        label={tText(UI_STRINGS.displayButtonSize, lang)}
        value={hudPct}
        min={80}
        max={140}
        fill="#f59e0b"
        valueClass="text-amber-800"
        onChange={(v) => set({ hudScale: v / 100 })}
        onHoldStart={onHoldStart}
      />
      <PercentSlider
        icon={<SunDim className={`${iconCls} text-sky-700`} aria-hidden />}
        label={tText(UI_STRINGS.displayButtonOpacity, lang)}
        value={opacityPct}
        min={50}
        max={100}
        fill="#38bdf8"
        valueClass="text-sky-800"
        onChange={(v) => set({ hudOpacity: v / 100 })}
        onHoldStart={onHoldStart}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0d261e]">
          <Hand className={`${iconCls} text-emerald-700`} aria-hidden />
          {tText(UI_STRINGS.displayHand, lang)}
        </span>
        <div className="flex gap-1" role="radiogroup" aria-label={tText(UI_STRINGS.displayHand, lang)}>
          {(['right', 'left'] as const).map((hand) => (
            <button
              key={hand}
              type="button"
              role="radio"
              aria-checked={prefs.hudHand === hand}
              onClick={() => set({ hudHand: hand })}
              className={`min-h-[32px] rounded-lg border-2 border-[#0d261e] px-2.5 text-[11px] font-black cursor-pointer ${
                prefs.hudHand === hand
                  ? 'bg-[#fde047] text-[#0d261e] shadow-[0_2px_0_#0d261e]'
                  : 'bg-white text-[#0d261e]/70'
              }`}
            >
              {tText(hand === 'right' ? UI_STRINGS.displayHandRight : UI_STRINGS.displayHandLeft, lang)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
