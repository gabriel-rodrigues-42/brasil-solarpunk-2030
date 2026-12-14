import { useState } from 'react';
import { Globe, Keyboard, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { ControlsModal } from './ControlsModal';
import type { Lang } from '../i18n/translations';

interface SettingsQuickButtonsProps {
  lang: Lang;
  muted: boolean;
  hapticsEnabled: boolean;
  onToggleLang: () => void;
  onToggleHaptics: () => void;
  onToggleMute: () => void;
  /** Grow the buttons at the `lg` breakpoint (title lobby); the pause modal stays compact. */
  responsive?: boolean;
  /** Show the keyboard-controls button (hidden in the phone title menu, where there is no keyboard). */
  showControls?: boolean;
  className?: string;
}

/** Language / haptics / audio toggles shared by the title lobby and the pause menu. */
export function SettingsQuickButtons({
  lang,
  muted,
  hapticsEnabled,
  onToggleLang,
  onToggleHaptics,
  onToggleMute,
  responsive = false,
  showControls = true,
  className = '',
}: SettingsQuickButtonsProps) {
  const lg = (cls: string) => (responsive ? ` ${cls}` : '');
  const [controlsOpen, setControlsOpen] = useState(false);
  const iconBtn = `comic-btn-cream min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl p-1.5${lg('lg:p-2')} cursor-pointer`;
  return (
    <div className={`flex items-center ${className}`}>
      <button
        type="button"
        onClick={onToggleLang}
        aria-label={
          lang === 'pt'
            ? 'Idioma: Português — mudar para Inglês'
            : 'Language: English — switch to Portuguese'
        }
        title={lang === 'pt' ? 'Mudar idioma' : 'Switch language'}
        className={`comic-btn-cream min-w-[40px] min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl ${responsive ? 'px-2.5 lg:px-3' : 'px-2'} py-1.5 text-[11px]${lg('lg:text-xs')} font-black cursor-pointer`}
      >
        <Globe className={`w-3.5 h-3.5${lg('lg:w-4 lg:h-4')} text-emerald-700 shrink-0`} />
        {lang === 'pt' ? 'PT' : 'EN'}
      </button>
      <button
        type="button"
        onClick={onToggleHaptics}
        aria-label={lang === 'pt' ? 'Vibração' : 'Haptics'}
        aria-pressed={hapticsEnabled}
        title={
          lang === 'pt'
            ? hapticsEnabled
              ? 'Vibração ligada'
              : 'Vibração desligada'
            : hapticsEnabled
              ? 'Haptics on'
              : 'Haptics off'
        }
        className={iconBtn}
      >
        <Vibrate className={`w-4 h-4 ${hapticsEnabled ? 'text-emerald-700' : 'text-slate-400'}`} />
      </button>
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={lang === 'pt' ? 'Silenciar áudio' : 'Mute audio'}
        aria-pressed={muted}
        title={
          lang === 'pt'
            ? muted
              ? 'Áudio silenciado'
              : 'Silenciar áudio'
            : muted
              ? 'Audio muted'
              : 'Mute audio'
        }
        className={iconBtn}
      >
        {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4 text-emerald-700" />}
      </button>
      {showControls && (
        <button
          type="button"
          onClick={() => setControlsOpen(true)}
          aria-label={lang === 'pt' ? 'Controles do teclado' : 'Keyboard controls'}
          title={lang === 'pt' ? 'Controles' : 'Controls'}
          className={iconBtn}
        >
          <Keyboard className="w-4 h-4 text-emerald-700" />
        </button>
      )}
      {controlsOpen && <ControlsModal lang={lang} onClose={() => setControlsOpen(false)} />}
    </div>
  );
}
