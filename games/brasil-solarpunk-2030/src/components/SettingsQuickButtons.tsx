import { useEffect, useState } from 'react';
import { Globe, Keyboard, Maximize2, Minimize2, Power, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { ControlsModal } from './ControlsModal';
import type { Lang } from '../i18n/translations';
import { canUseFullscreen, isDesktopApp, quitDesktopApp, toggleAppFullscreen } from '../services/desktopBridge';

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
  const [isFs, setIsFs] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);
  const showFullscreen = canUseFullscreen();
  const desktopMode = isDesktopApp();
  const iconBtn = `comic-btn-cream min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-xl p-1.5${lg('lg:p-2')} cursor-pointer`;
  return (
    <div className={`flex flex-wrap items-center ${className}`}>
      <button
        type="button"
        onClick={onToggleLang}
        aria-label={
          lang === 'pt' ? 'Idioma: Português — mudar para Inglês' : 'Language: English — switch to Portuguese'
        }
        title={lang === 'pt' ? 'Mudar idioma' : 'Switch language'}
        className={`comic-btn-cream min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl ${responsive ? 'px-2.5 lg:px-3' : 'px-2'} py-1.5 text-[11px]${lg('lg:text-xs')} font-black cursor-pointer`}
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
        title={lang === 'pt' ? (muted ? 'Áudio silenciado' : 'Silenciar áudio') : muted ? 'Audio muted' : 'Mute audio'}
        className={iconBtn}
      >
        {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4 text-emerald-700" />}
      </button>
      {showControls && (
        <button
          type="button"
          onClick={() => setControlsOpen(true)}
          aria-label={lang === 'pt' ? 'Controles' : 'Controls'}
          title={lang === 'pt' ? 'Controles' : 'Controls'}
          className={iconBtn.replace('inline-flex', 'hidden sm:inline-flex')}
        >
          <Keyboard className="w-4 h-4 text-emerald-700" />
        </button>
      )}
      {showFullscreen && (
        <button
          type="button"
          onClick={() => {
            void toggleAppFullscreen().then((next) => setIsFs(next));
          }}
          aria-label={lang === 'pt' ? 'Tela cheia (F11)' : 'Fullscreen (F11)'}
          title={lang === 'pt' ? 'Tela cheia (F11)' : 'Fullscreen (F11)'}
          className={iconBtn}
        >
          {isFs ? (
            <Minimize2 className="w-4 h-4 text-emerald-700" />
          ) : (
            <Maximize2 className="w-4 h-4 text-emerald-700" />
          )}
        </button>
      )}
      {desktopMode && (
        <button
          type="button"
          onClick={quitDesktopApp}
          aria-label={lang === 'pt' ? 'Sair para o Steam / Desktop' : 'Quit to Steam / Desktop'}
          title={lang === 'pt' ? 'Sair do Jogo' : 'Quit Game'}
          className={iconBtn}
        >
          <Power className="w-4 h-4 text-rose-700" />
        </button>
      )}
      {controlsOpen && <ControlsModal lang={lang} onClose={() => setControlsOpen(false)} />}
    </div>
  );
}
