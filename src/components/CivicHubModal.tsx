import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
  Plus,
  Building2,
  Lock,
} from 'lucide-react';
import { LAWS, type LawId } from '../data/laws';
import { COSMETICS, REAL_GOOD_DEEDS_IDEAS, type CosmeticDef, type CosmeticId } from '../data/cosmetics';
import { assetUrl } from '../services/assetUrl';
import { META_UPGRADES, getMetaUpgradeCost, type MetaUpgradeId } from '../data/metaUpgrades';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { getTodayKey, type PlayerProfile } from '../services/storage';
import { CosmeticEmblem, GratitudeCrestIcon, HeroPortraitBadge, LawEmblem } from './GameIcons';
import { track } from '../services/analytics';
import { UiScale } from './UiScale';

interface CivicHubModalProps {
  lang: Lang;
  profile: PlayerProfile;
  onClose: () => void;
  onOpenProposalLink: (lawId: LawId) => void;
  onMarkProposalRead: (lawId: LawId) => void;
  onLogGoodDeed: (category: string, text: string) => boolean;
  onEquipCosmetic: (id: CosmeticId) => void;
  onBuyMetaUpgrade: (id: MetaUpgradeId) => void;
}

export function CivicHubModal({
  lang,
  profile,
  onClose,
  onOpenProposalLink,
  onMarkProposalRead,
  onLogGoodDeed,
  onEquipCosmetic,
  onBuyMetaUpgrade,
}: CivicHubModalProps) {
  const [tab, setTab] = useState<'proposals' | 'projects' | 'deeds' | 'cosmetics'>('proposals');
  const [expandedLawId, setExpandedLawId] = useState<LawId | null>(null);
  const [customDeed, setCustomDeed] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const deedsCount = profile.realGoodDeeds.length;
  const readCount = profile.readProposalIds.length;
  const todayKey = getTodayKey();
  const loggedCategoriesToday = profile.deedCategoriesByDate[todayKey] ?? [];
  const dailyDeedCapReached = loggedCategoriesToday.length >= 2;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const triggerDeed = (category: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const ok = onLogGoodDeed(category, clean);
    if (!ok) {
      showToast(
        lang === 'pt'
          ? 'Limite diário atingido (máx. 2 boas ações por dia) ou categoria já registrada hoje!'
          : 'Daily limit reached (max 2 real deeds per day) or category already logged today!',
      );
      return;
    }
    setCustomDeed('');
    showToast(tText(UI_STRINGS.deedLoggedToast, lang));
  };

  return (
    <div
      className="fixed inset-0 app-viewport w-full z-50 text-[#0d261e] overflow-hidden"
      style={{
        backgroundColor: '#fbf4e2',
        backgroundImage:
          'radial-gradient(rgba(13, 38, 30, 0.06) 1.25px, transparent 1.25px), linear-gradient(180deg, #fffaf0 0%, #f3e4c3 100%)',
        backgroundSize: '12px 12px, 100% 100%',
      }}
    >
      <UiScale className="flex flex-col">
      <div className="comic-azulejo-strip shrink-0" />

      {/* Full-Screen Sticky Comic Header */}
      <div className="shrink-0 bg-[#efe0bb] border-b-[3px] border-[#0d261e] safe-top">
        <div className="max-w-2xl mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-black cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#0d261e]" />
            <span>{lang === 'pt' ? 'Voltar' : 'Back'}</span>
          </button>

          <div className="comic-ribbon-emerald rounded-xl px-3 py-0.5 font-display text-sm sm:text-base truncate">
            {tText(UI_STRINGS.civicHub, lang)}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="comic-stat-box inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[13px] font-black text-amber-800 tabular-nums">
              <GratitudeCrestIcon className="w-3.5 h-3.5" />
              {profile.metaGratitude}
            </span>
            <span className="comic-stat-box inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[13px] font-black text-emerald-800 tabular-nums">
              <HeartHandshake className="w-3.5 h-3.5" />
              {deedsCount}
            </span>
          </div>
        </div>

        {/* 4 Tactile Comic Tabs */}
        <div className="max-w-2xl mx-auto px-3.5 pb-2.5">
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#e3d2a8] p-1 border-2 border-[#0d261e]">
            {(
              [
                ['proposals', lang === 'pt' ? 'Propostas' : 'Policies', `${readCount}/${LAWS.length}`],
                ['projects', lang === 'pt' ? 'Bairro' : 'Upgrades', null],
                ['deeds', lang === 'pt' ? 'Ações' : 'Deeds', null],
                ['cosmetics', lang === 'pt' ? 'Visuais' : 'Skins', null],
              ] as const
            ).map(([id, label, sub]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl py-1.5 px-1 text-[13px] sm:text-sm font-display leading-tight transition cursor-pointer flex flex-col items-center justify-center min-w-0 ${
                  tab === id
                    ? 'bg-[#facc15] text-[#0d261e] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e]'
                    : 'text-[#214538] hover:text-[#0d261e]'
                }`}
              >
                <span className="truncate max-w-full">{label}</span>
                {sub && <span className="text-[11px] font-black opacity-80 leading-none">{sub}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div className="shrink-0 max-w-2xl w-full mx-auto px-3.5 pt-2">
          <div className="rounded-xl bg-[#fef08a] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-3 py-1.5 text-sm font-black text-[#0d261e] text-center">
            {toast}
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 safe-bottom">
        <div className="max-w-2xl mx-auto">
          {/* TAB 1: REAL PROPOSALS */}
          {tab === 'proposals' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-3 mb-4">
                <HeroPortraitBadge mood="coach" className="w-14 h-14" />
                <div className="comic-speech flex-1 rounded-2xl px-3 py-1.5 text-[13px] sm:text-sm font-bold leading-snug">
                  {lang === 'pt'
                    ? 'Abra a proposta real em gabriel-rodrigues.com para desbloquear a confirmação de leitura (+1 ação real)!'
                    : 'Open the real proposal on gabriel-rodrigues.com first to unlock confirming it as read (+1 real deed)!'}
                </div>
              </div>

              {LAWS.map((law) => {
                const isRead = profile.readProposalIds.includes(law.id);
                const openedAt = profile.openedProposalAt[law.id];
                const dwellLeftSec = openedAt ? Math.max(0, Math.ceil((10_000 - (nowMs - openedAt)) / 1000)) : -1;
                const canConfirmRead = Boolean(openedAt) && dwellLeftSec === 0;
                const isOpen = expandedLawId === law.id;
                return (
                  <div
                    key={law.id}
                    className={`rounded-2xl border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e] overflow-hidden transition ${
                      isOpen ? 'bg-[#fffef8]' : 'bg-[#fffaf0]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedLawId(isOpen ? null : law.id)}
                      className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <LawEmblem id={law.id} className="w-11 h-11" />
                      <div className="flex-1 min-w-0">
                        <div className="font-display text-base sm:text-base text-[#0d261e] leading-tight truncate">
                          {tText(law.title, lang)}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-800">
                            {tText(law.stage, lang)}
                          </span>
                          {isRead && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-200 border border-[#0d261e] px-1.5 py-0.5 text-[11px] font-black text-[#0d261e]">
                              <CheckCircle2 className="w-3 h-3" />
                              {lang === 'pt' ? 'Lida' : 'Read'}
                            </span>
                          )}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#0d261e] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#2e5748] shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-3 pb-3 pt-2 border-t-2 border-dashed border-[#0d261e]/20 space-y-2 bg-[#fbf4e2]">
                        <p className="text-sm font-bold text-[#0d261e] leading-relaxed">
                          {tText(law.realProposalSummary, lang)}
                        </p>
                        <p className="text-[13px] font-semibold text-[#1e4638] leading-snug bg-[#fffdf7] rounded-xl px-2.5 py-1.5 border-2 border-[#0d261e]/20">
                          <span className="font-black text-emerald-800">
                            {lang === 'pt' ? 'Por que importa: ' : 'Why it matters: '}
                          </span>
                          {tText(law.whyItMatters, lang)}
                        </p>
                        <p className="text-[13px] font-extrabold text-amber-900 bg-[#fef3c7] rounded-xl px-2.5 py-1.5 border-2 border-[#0d261e]/25">
                          {lang === 'pt' ? 'No jogo: ' : 'In-game: '}
                          {tText(law.shortEffect, lang)}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <a
                            href={tText(law.proposalUrl, lang)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => {
                              track('proposal_open', { law: law.id, from: 'hub' });
                              onOpenProposalLink(law.id);
                            }}
                            className="comic-btn-cream inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm font-black text-sky-900"
                          >
                            <span>{tText(UI_STRINGS.readProposal, lang)}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            disabled={isRead || !canConfirmRead}
                            onClick={() => onMarkProposalRead(law.id)}
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm font-display ${
                              isRead
                                ? 'bg-emerald-200 text-[#0d261e] border-2 border-[#0d261e] cursor-default'
                                : canConfirmRead
                                  ? 'comic-btn-gold cursor-pointer'
                                  : 'bg-[#e3d2a8] text-[#5c6d65] border-2 border-[#0d261e]/35 cursor-not-allowed'
                            }`}
                          >
                            {isRead ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : !canConfirmRead ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isRead
                                ? tText(UI_STRINGS.alreadyRead, lang)
                                : canConfirmRead
                                  ? tText(UI_STRINGS.markRead, lang)
                                  : dwellLeftSec > 0
                                    ? lang === 'pt'
                                      ? `Lendo (${dwellLeftSec}s)...`
                                      : `Reading (${dwellLeftSec}s)...`
                                    : lang === 'pt'
                                      ? 'Abra primeiro'
                                      : 'Open link first'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: PROJETOS DE BAIRRO */}
          {tab === 'projects' && (
            <div className="space-y-3">
              <div className="comic-stat-box rounded-2xl p-3 flex items-center justify-between gap-3 bg-[#fef3c7]">
                <div>
                  <div className="font-display text-base text-[#0d261e] flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-700" />
                    <span>
                      {lang === 'pt' ? 'Projetos de Bairro (Permanente)' : 'Neighborhood Projects (Permanent)'}
                    </span>
                  </div>
                  <p className="text-[13px] font-bold text-[#274e3f] mt-0.5">
                    {lang === 'pt'
                      ? '10% da Gratidão de cada partida entra no seu fundo para melhorias permanentes!'
                      : '10% of Gratitude earned each run goes into your permanent upgrade fund!'}
                  </p>
                </div>
                <span className="comic-stat-box inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-base font-black text-amber-800 shrink-0 tabular-nums">
                  <GratitudeCrestIcon className="w-4 h-4" />
                  {profile.metaGratitude}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {META_UPGRADES.map((up) => {
                  const lv = profile.metaLevels[up.id] ?? 0;
                  const maxed = lv >= up.maxLevel;
                  const cost = getMetaUpgradeCost(up, lv);
                  const canBuy = !maxed && profile.metaGratitude >= cost;

                  return (
                    <div
                      key={up.id}
                      className="comic-stat-box rounded-2xl p-3.5 flex flex-col justify-between gap-3 bg-[#fffdf7]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <h3 className="font-display text-base text-[#0d261e]">{tText(up.name, lang)}</h3>
                          <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-emerald-200 border-2 border-[#0d261e] text-[#0d261e] tabular-nums">
                            {lv}/{up.maxLevel}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#234d3e] leading-snug">
                          {tText(up.description, lang)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyMetaUpgrade(up.id)}
                        className={`w-full rounded-xl py-2 text-sm font-display inline-flex items-center justify-center gap-1.5 ${
                          maxed
                            ? 'bg-emerald-200 text-[#0d261e] border-2 border-[#0d261e] cursor-default'
                            : canBuy
                              ? 'comic-btn-gold cursor-pointer'
                              : 'bg-[#e3d2a8] text-[#5c6d65] border-2 border-[#0d261e]/35 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? (
                          <span>{lang === 'pt' ? 'Nível Máximo ✓' : 'Max Level ✓'}</span>
                        ) : (
                          <>
                            <span>{lang === 'pt' ? 'Melhorar' : 'Upgrade'}</span>
                            <GratitudeCrestIcon className="w-3.5 h-3.5" />
                            <span>{cost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: REAL GOOD DEEDS */}
          {tab === 'deeds' && (
            <div className="space-y-3">
              <div className="comic-stat-box rounded-2xl p-3.5 space-y-3.5 bg-[#fffdf7]">
                <p className="text-sm font-black text-[#0d261e]">
                  {lang === 'pt'
                    ? `Registre até 2 boas ações reais por dia (${loggedCategoriesToday.length}/2 hoje) para desbloquear visuais:`
                    : `Log up to 2 real good deeds per day (${loggedCategoriesToday.length}/2 today) to unlock skins:`}
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customDeed}
                    onChange={(e) => setCustomDeed(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') triggerDeed('custom', customDeed);
                    }}
                    disabled={dailyDeedCapReached || loggedCategoriesToday.includes('custom')}
                    placeholder={
                      dailyDeedCapReached
                        ? lang === 'pt'
                          ? 'Meta de 2 ações reais concluída hoje ✓'
                          : 'Daily 2-deed goal completed today ✓'
                        : lang === 'pt'
                          ? 'Descreva sua boa ação real de hoje...'
                          : 'Describe your real good deed today...'
                    }
                    className="flex-1 min-w-0 rounded-xl bg-[#fbf4e2] border-2 border-[#0d261e] px-3 py-2 text-sm font-bold text-[#0d261e] placeholder:text-[#5b7469] focus:outline-none focus:bg-white disabled:opacity-60"
                  />
                  <button
                    type="button"
                    disabled={
                      dailyDeedCapReached ||
                      loggedCategoriesToday.includes('custom') ||
                      customDeed.trim().length < 4
                    }
                    onClick={() => triggerDeed('custom', customDeed)}
                    className="comic-btn-gold rounded-xl font-display text-sm px-3.5 py-2 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    +1
                  </button>
                </div>

                <div className="space-y-1.5 pt-0.5">
                  {REAL_GOOD_DEEDS_IDEAS.map((idea, idx) => {
                    const cat = `idea_${idx}`;
                    const doneToday = loggedCategoriesToday.includes(cat);
                    const disabled = doneToday || dailyDeedCapReached;
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={disabled}
                        onClick={() => triggerDeed(cat, tText(idea, lang))}
                        className={`w-full text-left rounded-xl border-2 px-3 py-2 text-sm font-bold flex items-center justify-between gap-2 transition ${
                          disabled
                            ? 'bg-[#efe4c8] border-[#0d261e]/25 text-[#5c7268] cursor-default'
                            : 'bg-[#fbf4e2] hover:bg-[#fef3c7] border-[#0d261e] text-[#0d261e] cursor-pointer'
                        }`}
                      >
                        <span>{tText(idea, lang)}</span>
                        {doneToday ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <Plus className="w-4 h-4 text-amber-700 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {profile.realGoodDeeds.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-900 px-1">
                    {lang === 'pt' ? 'Registradas' : 'Logged Deeds'}
                  </h4>
                  {profile.realGoodDeeds.slice(0, 10).map((entry) => (
                    <div
                      key={entry.id}
                      className="comic-stat-box rounded-xl px-3 py-2 text-sm font-bold text-[#0d261e] flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{entry.text}</span>
                      <span className="text-xs font-black text-emerald-800 shrink-0 tabular-nums">
                        {new Date(entry.createdAt).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: COSMETIC SKINS */}
          {tab === 'cosmetics' && (
            <div className="grid grid-cols-2 gap-2.5">
              {COSMETICS.map((cos) => {
                const mapLocked = Boolean(cos.requiresMap && !profile.clearedMaps.includes(cos.requiresMap as never));
                const unlocked = deedsCount >= cos.requiredDeeds && !mapLocked;
                const equipped = profile.equippedCosmetic === cos.id;
                return (
                  <div
                    key={cos.id}
                    className={`rounded-2xl border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e] p-3 flex flex-col justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#fef3c7]'
                        : unlocked
                          ? 'bg-[#fffdf7]'
                          : 'bg-[#e7dac0] opacity-85'
                    }`}
                  >
                    <div>
                      <SkinPreview cos={cos} dim={!unlocked} />
                      <div className="flex items-center justify-between mb-1.5">
                        <CosmeticEmblem id={cos.id} className="w-7 h-7" />
                        <span className="text-xs font-black text-amber-800 inline-flex items-center gap-0.5">
                          <Sparkles className="w-3 h-3" />
                          {mapLocked
                            ? lang === 'pt'
                              ? 'Mapa 4'
                              : 'Map 4'
                            : cos.requiredDeeds === 0
                            ? lang === 'pt'
                              ? 'Livre'
                              : 'Free'
                            : `${Math.min(deedsCount, cos.requiredDeeds)}/${cos.requiredDeeds}`}
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base text-[#0d261e] leading-tight">
                        {tText(cos.name, lang)}
                      </h3>
                      <p className="text-[13px] font-semibold text-[#234d3e] mt-1 leading-snug">
                        {tText(cos.description, lang)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={() => onEquipCosmetic(cos.id)}
                      className={`w-full rounded-xl py-1.5 text-[13px] font-display ${
                        equipped
                          ? 'bg-emerald-200 text-[#0d261e] border-2 border-[#0d261e] cursor-default'
                          : unlocked
                            ? 'comic-btn-emerald cursor-pointer'
                            : 'bg-[#d8c8a2] text-[#4c5f57] border-2 border-[#0d261e]/35 cursor-not-allowed'
                      }`}
                    >
                      {equipped
                        ? tText(UI_STRINGS.equipped, lang)
                        : unlocked
                          ? tText(UI_STRINGS.equip, lang)
                          : mapLocked
                            ? lang === 'pt'
                              ? 'Vença o Mapa 4'
                              : 'Clear Map 4'
                            : `${cos.requiredDeeds} ${lang === 'pt' ? 'ações' : 'deeds'}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </UiScale>
    </div>
  );
}

/** Big preview of Gabriel in the outfit (falls back to a tinted base sprite until the art lands). */
function SkinPreview({ cos, dim }: { cos: CosmeticDef; dim: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = !failed && cos.preview ? cos.preview : assetUrl('/assets/sprites/gabriel.webp');
  const ring = `#${cos.ringColor.toString(16).padStart(6, '0')}`;
  return (
    <div
      className="relative mx-auto mb-2 w-28 h-28 rounded-2xl border-2 border-[#0d261e]/20 overflow-hidden"
      style={{ background: `radial-gradient(circle at 50% 70%, ${ring}66, transparent 70%)` }}
    >
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        className={`w-full h-full object-contain ${dim ? 'grayscale opacity-60' : ''}`}
        draggable={false}
      />
    </div>
  );
}
