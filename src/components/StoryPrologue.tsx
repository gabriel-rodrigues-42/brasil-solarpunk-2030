import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, FastForward, Play } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { getMap, type MapId } from '../data/maps';
import { getPrologue, type PrologueMood, type ProloguePortrait } from '../data/prologues';
import { assetUrl } from '../services/assetUrl';
import { soundEngine } from '../services/audio';
import { haptics } from '../services/haptics';
import { KeyCap, isTypingTarget } from './KeyCap';

const PORTRAITS: Record<ProloguePortrait, string> = {
  determined: assetUrl('/assets/portraits/gabriel_determined.webp'),
  resolute: assetUrl('/assets/portraits/gabriel_resolute.webp'),
  victory: assetUrl('/assets/portraits/gabriel_victory.webp'),
  coach: assetUrl('/assets/portraits/gabriel_coach.webp'),
};

/** Art grade per panel mood: same map card, three very different reads. */
const MOOD_STYLE: Record<PrologueMood, { filter: string; overlay: string; frame: string }> = {
  triumph: {
    filter: 'saturate(1.18) brightness(1.04)',
    overlay: 'linear-gradient(180deg, rgba(254,240,138,0.18) 0%, transparent 45%, rgba(6,21,17,0.55) 100%)',
    frame: '#fde047',
  },
  threat: {
    filter: 'grayscale(0.35) sepia(0.45) hue-rotate(-28deg) saturate(1.4) brightness(0.62) contrast(1.15)',
    overlay:
      'radial-gradient(circle at 50% 40%, transparent 20%, rgba(76,5,25,0.55) 80%), linear-gradient(180deg, rgba(127,29,29,0.25), rgba(6,10,8,0.7))',
    frame: '#f43f5e',
  },
  call: {
    filter: 'saturate(1.25) brightness(1.08) contrast(1.05)',
    overlay:
      'radial-gradient(circle at 50% 120%, rgba(250,204,21,0.55), transparent 60%), linear-gradient(180deg, transparent 40%, rgba(6,21,17,0.7) 100%)',
    frame: '#34d399',
  },
};

interface StoryPrologueProps {
  lang: Lang;
  mapId: MapId;
  /** Fired when the last panel is confirmed or the player skips. */
  onDone: () => void;
}

/**
 * Act I → Act II story bridge: 3 full-bleed comic panels (tap / A / Enter to advance, B / Esc to skip).
 * Reuses each map's card art with mood grading + Gabriel portraits, so it needs no new assets.
 */
export function StoryPrologue({ lang, mapId, onDone }: StoryPrologueProps) {
  const prologue = getPrologue(mapId);
  const map = getMap(mapId);
  const [idx, setIdx] = useState(0);
  const doneRef = useRef(false);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const panel = prologue.panels[idx];
  const isLast = idx === prologue.panels.length - 1;
  const mood = MOOD_STYLE[panel.mood];

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [onDone]);

  const advance = useCallback(() => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    if (isLast) finish();
    else setIdx((i) => Math.min(i + 1, prologue.panels.length - 1));
  }, [finish, isLast, prologue.panels.length]);

  const skip = useCallback(() => {
    soundEngine.playUiClick();
    finish();
  }, [finish]);

  useEffect(() => {
    nextBtnRef.current?.focus({ preventScroll: true });
  }, [idx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || isTypingTarget(e)) return;
      // A focused button handles its own Enter/Space; only catch keys aimed at the page.
      const onButton = e.target instanceof HTMLElement && e.target.closest('button');
      if (e.key === 'Escape') {
        e.preventDefault();
        skip();
      } else if (e.key === 'ArrowRight' || (!onButton && (e.key === 'Enter' || e.key === ' '))) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, skip]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${lang === 'pt' ? 'Prólogo' : 'Prologue'}: ${prologue.title[lang]}`}
      data-story-prologue={mapId}
      className="fixed inset-0 app-viewport z-[70] bg-[#040d0a] text-white flex flex-col overflow-hidden select-none"
      style={{
        backgroundImage: 'radial-gradient(rgba(253,224,71,0.06) 1.3px, transparent 1.3px)',
        backgroundSize: '12px 12px',
      }}
    >
      {/* Top bar: chapter ribbon + skip */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 pt-3 safe-top">
        <div className="min-w-0">
          <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.2em] text-[#fde047]/85">
            {lang === 'pt' ? `Prólogo • Mapa ${map.order}` : `Prologue • Map ${map.order}`}
          </div>
          <div className="font-display text-lg sm:text-2xl leading-tight truncate">{prologue.title[lang]}</div>
        </div>
        <button
          type="button"
          data-gp-back="true"
          data-story-skip
          onClick={skip}
          aria-label={lang === 'pt' ? 'Pular' : 'Skip'}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs sm:text-sm font-bold text-white/85 cursor-pointer transition"
        >
          <FastForward className="w-4 h-4" />
          <span>{lang === 'pt' ? 'Pular' : 'Skip'}</span>
          <KeyCap className="ml-0.5">Esc</KeyCap>
        </button>
      </div>

      {/* Comic panel */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-3 sm:px-6 py-3">
        <div
          key={idx}
          onClick={advance}
          className="animate-prologue-panel relative w-full max-w-[980px] h-full max-h-[min(100%,620px)] rounded-[18px] overflow-hidden cursor-pointer border-[4px] bg-black"
          style={{ borderColor: mood.frame, boxShadow: `0 0 0 3px #040d0a, 0 0 40px ${mood.frame}40` }}
        >
          <img
            src={map.card}
            alt=""
            draggable={false}
            className="animate-prologue-kenburns absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: panel.focus, filter: mood.filter }}
          />
          <div className="absolute inset-0" style={{ background: mood.overlay }} />
          {panel.mood === 'call' && (
            <div
              aria-hidden
              className="animate-sunbeam absolute left-1/2 top-full w-[900px] h-[900px] rounded-full pointer-events-none"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.22) 0deg 10deg, transparent 10deg 28deg)',
                maskImage: 'radial-gradient(circle, black 10%, transparent 62%)',
                WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 62%)',
              }}
            />
          )}

          {/* Narration caption box */}
          <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-auto sm:max-w-[62%]">
            <div
              className={`inline-block rounded-md border-[2.5px] border-[#0d261e] shadow-[3px_3px_0_#0d261e] px-3 py-2 text-[#0d261e] ${
                panel.mood === 'call'
                  ? 'bg-[#34d399] font-display text-base sm:text-xl tracking-wide'
                  : 'bg-[#fde047] text-[13px] sm:text-base font-bold leading-snug'
              }`}
            >
              {panel.caption[lang]}
            </div>
          </div>

          {/* Gabriel speech balloon */}
          {panel.speech && (
            <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-[60%] flex items-end gap-2.5 sm:flex-row-reverse">
              {panel.portrait && (
                <img
                  src={PORTRAITS[panel.portrait]}
                  alt=""
                  draggable={false}
                  className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 rounded-full border-[3px] border-[#fde047] bg-[#0d261e] object-cover shadow-[0_4px_0_#0d261e]"
                />
              )}
              <div className="relative flex-1 sm:flex-none rounded-2xl border-[2.5px] border-[#0d261e] bg-white px-3.5 py-2.5 shadow-[3px_3px_0_#0d261e]">
                <p className="text-[#0d261e] text-sm sm:text-lg font-extrabold leading-snug">{panel.speech[lang]}</p>
              </div>
            </div>
          )}
          {!panel.speech && panel.portrait && (
            <img
              src={PORTRAITS[panel.portrait]}
              alt=""
              draggable={false}
              className="absolute bottom-3 right-3 w-16 h-16 sm:w-24 sm:h-24 rounded-full border-[3px] border-[#fde047] bg-[#0d261e] object-cover shadow-[0_4px_0_#0d261e]"
            />
          )}
        </div>
      </div>

      {/* Footer: progress pips + advance */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 pb-4 safe-bottom">
        <div className="flex items-center gap-1.5" aria-hidden>
          {prologue.panels.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                i === idx ? 'w-7 bg-[#fde047]' : i < idx ? 'w-2 bg-[#fde047]/60' : 'w-2 bg-white/20'
              }`}
            />
          ))}
        </div>
        <button
          ref={nextBtnRef}
          type="button"
          data-gp-default="true"
          data-story-next
          onClick={advance}
          className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 font-display text-base sm:text-lg cursor-pointer ${
            isLast ? 'comic-btn-gold animate-cta-pulse' : 'comic-btn-cream'
          }`}
        >
          {isLast ? (
            <>
              <Play className="w-5 h-5 fill-[#0d261e]" />
              <span>{lang === 'pt' ? 'Começar Ato II' : 'Start Act II'}</span>
            </>
          ) : (
            <>
              <span>{lang === 'pt' ? 'Próximo' : 'Next'}</span>
              <ChevronRight className="w-5 h-5" />
            </>
          )}
          <KeyCap className="ml-0.5">Enter</KeyCap>
        </button>
      </div>
    </div>
  );
}
