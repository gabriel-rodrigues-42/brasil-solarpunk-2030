import { Music, Volume2, VolumeX } from 'lucide-react';
import type { Lang } from '../i18n/translations';

interface VolumeSlidersProps {
  lang: Lang;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
  /** Compact spacing for dropdown menus (Title gear menu). */
  compact?: boolean;
}

function sliderBackground(pct: number, fillHex: string) {
  const clamped = Math.max(0, Math.min(100, pct));
  return {
    background: `linear-gradient(90deg, ${fillHex} 0%, ${fillHex} ${clamped}%, #e7d8b5 ${clamped}%, #e7d8b5 100%)`,
  };
}

/** Separate Music & Effects volume sliders (0–100%), shared by PauseModal and TitleScreen settings menus. */
export function VolumeSliders({
  lang,
  musicVolume,
  sfxVolume,
  muted,
  onChangeMusicVolume,
  onChangeSfxVolume,
  compact = false,
}: VolumeSlidersProps) {
  const musicLabel = lang === 'pt' ? 'Música' : 'Music';
  const sfxLabel = lang === 'pt' ? 'Efeitos' : 'Effects';

  return (
    <div
      className={`rounded-2xl border-2 border-[#0d261e] bg-[#fffdf7] ${
        compact ? 'px-2.5 py-2 space-y-2' : 'px-3 py-2.5 space-y-2.5 shadow-[0_3px_0_#0d261e]'
      } ${muted ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
          {lang === 'pt' ? 'Volume' : 'Volume'}
        </span>
        {muted && (
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 border border-rose-400 px-1.5 py-0.5 text-[11px] font-black text-rose-700 leading-none">
            <VolumeX className="w-3 h-3" />
            {lang === 'pt' ? 'Mudo' : 'Muted'}
          </span>
        )}
      </div>

      <label className="block space-y-1">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#0d261e]">
          <span className="inline-flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{musicLabel}</span>
          </span>
          <span className="tabular-nums text-[11px] font-black text-emerald-800">{musicVolume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={musicVolume}
          aria-label={musicLabel}
          onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
          style={sliderBackground(musicVolume, '#10b981')}
          className="comic-range w-full block"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#0d261e]">
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>{sfxLabel}</span>
          </span>
          <span className="tabular-nums text-[11px] font-black text-amber-800">{sfxVolume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={sfxVolume}
          aria-label={sfxLabel}
          onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
          style={sliderBackground(sfxVolume, '#f59e0b')}
          className="comic-range w-full block"
        />
      </label>
    </div>
  );
}
