import { ArrowLeft, Smartphone, Monitor, ShieldCheck } from 'lucide-react';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { GratitudeCrestIcon, HeroPortraitBadge, HudActionComicIcon, SolarpunkSunIcon, WeaponEmblem } from './GameIcons';
import { UiScale } from './UiScale';
import { useHotkeys } from './KeyCap';

interface HowToPlayModalProps {
  lang: Lang;
  onClose: () => void;
}

export function HowToPlayModal({ lang, onClose }: HowToPlayModalProps) {
  useHotkeys((e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tText(UI_STRINGS.howToPlay, lang)}
      className="fixed inset-0 app-viewport w-full z-50 text-[#0d261e] animate-modal-pop overflow-hidden"
      style={{
        backgroundColor: '#fbf4e2',
        backgroundImage:
          'radial-gradient(rgba(13, 38, 30, 0.06) 1.25px, transparent 1.25px), linear-gradient(180deg, #fffaf0 0%, #f3e4c3 100%)',
        backgroundSize: '12px 12px, 100% 100%',
      }}
    >
      <UiScale className="flex flex-col">
        <div className="comic-azulejo-strip shrink-0" />

        {/* Sticky Comic Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 short-landscape:py-1.5 safe-top safe-x [--safe-x-min:1rem] bg-[#efe0bb] border-b-[3px] border-[#0d261e]">
          <button
            type="button"
            onClick={onClose}
            data-gp-back="true"
            className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#0d261e]" />
            <span>{lang === 'pt' ? 'Voltar' : 'Back'}</span>
          </button>

          <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 font-display text-sm sm:text-base">
            {tText(UI_STRINGS.howToPlay, lang)}
          </div>

          <div className="w-16" />
        </div>

        {/* Scrollable Guide Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 short-landscape:py-3 safe-x [--safe-x-min:1rem] max-w-xl short-landscape:max-w-2xl w-full mx-auto space-y-3">
          <div className="flex items-center gap-3">
            <HeroPortraitBadge mood="coach" className="w-16 h-16" />
            <div className="comic-speech flex-1 rounded-2xl px-3.5 py-2 text-sm sm:text-base font-bold leading-snug">
              {tText(UI_STRINGS.howToPlaySubtitle, lang)}
            </div>
          </div>

          {/* Step 1 */}
          <div className="comic-stat-box rounded-2xl p-3.5 flex items-start gap-3">
            <WeaponEmblem id="solar_pulse" className="w-12 h-12" />
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-sky-800">
                {lang === 'pt' ? '1. Combate & XP' : '1. Combat & XP'}
              </div>
              <p className="text-sm sm:text-base text-[#0d261e] font-bold mt-0.5 leading-snug">
                {tText(UI_STRINGS.howItWorks1, lang)}
              </p>
              <p className="text-sm text-sky-900 font-bold mt-1 leading-snug">
                {lang === 'pt'
                  ? 'Até 4 armas + 4 itens (5 depois do Mapa 2). Arma no Nv. 5 + seu item par (ou lei) = ★ EVOLUÇÃO. Cada chefe deixa um Baú do Mandato. Libertar 2 bairros dá 1 reviver.'
                  : 'Up to 4 weapons + 4 items (5 after Map 2). A Lv 5 weapon + its paired item (or law) = ★ EVOLUTION. Every boss drops a Mandate Chest. Liberating 2 districts earns 1 revive.'}
              </p>
            </div>
          </div>

          <p className="hidden pointer-fine:block text-[13px] text-center font-bold text-[#0d261e]/80">
            {lang === 'pt'
              ? '⌨ Teclado: WASD move, Espaço/Shift dash, 1–4 loja, 1/2/3 escolhe carta, Esc pausa. Lista completa no botão ⌨ das configurações.'
              : '⌨ Keyboard: WASD move, Space/Shift dash, 1–4 shop, 1/2/3 pick a card, Esc pause. Full list under the ⌨ settings button.'}
          </p>

          {/* Step 2 */}
          <div className="comic-stat-box rounded-2xl p-3.5 flex items-start gap-3 bg-[#fffbeb]">
            <div className="w-12 h-12 rounded-2xl bg-amber-200 border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] flex items-center justify-center shrink-0 p-1.5">
              <GratitudeCrestIcon className="w-full h-full" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-800">
                {lang === 'pt' ? '2. Boas Ações = Gratidão' : '2. Good Actions = Gratitude'}
              </div>
              <p className="text-sm sm:text-base text-[#0d261e] font-bold mt-0.5 leading-snug">
                {tText(UI_STRINGS.howItWorks2, lang)}
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="comic-stat-box rounded-2xl p-3.5 flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-200 border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] flex items-center justify-center shrink-0 p-1.5">
              <HudActionComicIcon kind="law" className="w-full h-full" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-emerald-800">
                {lang === 'pt' ? '3. Vida, Apoio & Leis Reais' : '3. Life, Allies & Real Laws'}
              </div>
              <p className="text-sm sm:text-base text-[#0d261e] font-bold mt-0.5 leading-snug">
                {tText(UI_STRINGS.howItWorks3, lang)}
              </p>
            </div>
          </div>

          {/* Extra Tip */}
          <div className="comic-stat-box rounded-2xl p-3.5 flex items-start gap-3 bg-emerald-50">
            <div className="w-12 h-12 rounded-2xl bg-lime-200 border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] flex items-center justify-center shrink-0 p-1.5">
              <SolarpunkSunIcon className="w-full h-full" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lang === 'pt' ? 'Dica Pro: Física & Dash' : 'Pro Tip: Physics & Dash'}</span>
              </div>
              <p className="text-sm text-[#193d30] font-bold mt-0.5 leading-snug">
                {lang === 'pt'
                  ? 'Use o Dash para atravessar e destruir barricadas de lobistas (dão XP + Gratidão extra!) e acompanhe os pontos dourados no mini-radar.'
                  : 'Dash straight through lobbyist barricades to shatter them for bonus XP & Gratitude, and track golden pings on the mini-radar.'}
              </p>
              <p className="text-sm text-amber-900 font-bold mt-1 leading-snug">
                {lang === 'pt'
                  ? '🔥 OLÉ! & Combo: atravesse tiros ou ataques corpo a corpo no Dash para dar OLÉ! (recarga mais rápida, +2 ✦ e rajada de fogo). Cada OLÉ!, boa ação ou bancada sobe seu multiplicador até ×2.0 em Gratidão e pontos — levar dano desce só 1 degrau.'
                  : '🔥 OLÉ! & Combo: dash through shots or melee hits for an OLÉ! (faster dash recharge, +2 ✦ and a fire-rate burst). Every OLÉ!, good deed or caucus raises your Gratitude & Score combo up to ×2.0 — taking damage drops only 1 step.'}
              </p>
            </div>
          </div>

          {/* The mandate ladder */}
          <div className="comic-stat-box rounded-2xl p-3.5 space-y-1.5 bg-[#fef3c7]">
            <div className="text-xs font-black uppercase tracking-wider text-amber-800">
              {lang === 'pt' ? '4. Os 4 mapas do mandato' : '4. The 4 mandate maps'}
            </div>
            <p className="text-sm text-[#0d261e] font-bold leading-snug">
              {lang === 'pt'
                ? 'Prefeitura → Governo do Estado → Força-Tarefa Federal → Presidência. Vencer um mapa libera o próximo e te deixa mais forte em TODOS: +2 aliados, um bônus permanente e Gratidão para as Propostas.'
                : 'City Hall → State Government → Federal Task Force → Presidency. Clearing a map unlocks the next and makes you stronger on ALL of them: +2 allies, a permanent perk and Gratitude for Proposals.'}
            </p>
            <p className="text-sm text-amber-900 font-bold leading-snug">
              {lang === 'pt'
                ? 'Cada mapa tem sua ameaça: a maré sobe no Mapa 2, o fogo espalha no Mapa 3 e, em Brasília, segure as bancadas (anéis) antes que o lobby compre de volta.'
                : 'Each map has its own threat: the tide rises on Map 2, fire spreads on Map 3 and, in Brasília, hold the caucus rings before the lobby buys them back.'}
            </p>
          </div>

          {/* Controls */}
          <div className="comic-stat-box rounded-2xl p-3.5 space-y-2 bg-[#fffdf7]">
            <div className="text-xs font-black uppercase tracking-wider text-emerald-800">
              {tText(UI_STRINGS.controlsTitle, lang)}
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#0d261e]">
              <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{tText(UI_STRINGS.controlsMobile, lang)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#234d3e]">
              <Monitor className="w-4 h-4 text-sky-700 shrink-0" />
              <span>{tText(UI_STRINGS.controlsDesktop, lang)}</span>
            </div>
          </div>
        </div>

        {/* Bottom Close CTA */}
        <div className="shrink-0 px-4 py-3 short-landscape:py-2 safe-bottom safe-x [--safe-x-min:1rem] bg-[#efe0bb] border-t-[3px] border-[#0d261e]">
          <div className="max-w-xl mx-auto">
            <button
              type="button"
              onClick={onClose}
              data-gp-default="true"
              className="w-full comic-btn-gold rounded-2xl py-3 short-landscape:py-2 font-display text-lg short-landscape:text-base cursor-pointer"
            >
              {lang === 'pt' ? 'Entendi — Bora Jogar!' : 'Got It — Let’s Play!'}
            </button>
          </div>
        </div>
      </UiScale>
    </div>
  );
}
