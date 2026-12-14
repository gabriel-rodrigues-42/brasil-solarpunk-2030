import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Infinity as InfinityIcon, Lock, Play, Skull, Swords, Wind } from 'lucide-react';
import { ComicSheet } from './ComicSheet';
import { WeaponEmblem } from './GameIcons';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { MAPS, MAP_LADDER, isMapUnlocked, type MapId } from '../data/maps';
import { STARTER_WEAPONS, isStarterWeaponUnlocked, type StarterWeaponId } from '../data/rewards';
import { PACTS, crownsText, pactBonusPct, type PactId } from '../data/pacts';
import { WEAPONS_BY_ID } from '../data/weapons';
import type { PlayerProfile } from '../services/storage';

interface LoadoutSheetProps {
  lang: Lang;
  profile: PlayerProfile;
  clearedMaps: readonly MapId[];
  selectedStarter: StarterWeaponId;
  onSelectMap: (id: MapId) => void;
  onSelectStarter: (id: StarterWeaponId) => void;
  onTogglePact: (mapId: MapId, pactId: PactId) => void;
  onToggleFreeMandate: () => void;
  onPlay: () => void;
  onClose: () => void;
}

export function LoadoutSheet({
  lang,
  profile,
  clearedMaps,
  selectedStarter,
  onSelectMap,
  onSelectStarter,
  onTogglePact,
  onToggleFreeMandate,
  onPlay,
  onClose,
}: LoadoutSheetProps) {
  const [lockedPreviewId, setLockedPreviewId] = useState<StarterWeaponId | null>(null);

  const mapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;
  const openMaps = MAP_LADDER.filter((id) => isMapUnlocked(id, clearedMaps));
  const cycleMap = (dir: 1 | -1) => {
    const i = Math.max(0, openMaps.indexOf(mapDef.id));
    onSelectMap(openMaps[(i + dir + openMaps.length) % openMaps.length]);
  };

  const isMapCleared = clearedMaps.includes(mapDef.id);
  const crowns = profile.mapCrowns[mapDef.id] ?? 0;
  const pacts = isMapCleared ? profile.selectedPactsByMap[mapDef.id] ?? [] : [];
  const bonusPct = pactBonusPct(pacts);

  const firstLocked = STARTER_WEAPONS.find((k) => !isStarterWeaponUnlocked(k.id, clearedMaps)) ?? null;
  const lockedDef =
    (lockedPreviewId && !isStarterWeaponUnlocked(lockedPreviewId, clearedMaps)
      ? STARTER_WEAPONS.find((k) => k.id === lockedPreviewId)
      : null) ?? firstLocked;
  const lockedReqMap = lockedDef?.unlockedBy ? MAPS[lockedDef.unlockedBy] : null;
  const unlockText = (reqMapId: MapId) => {
    const req = MAPS[reqMapId];
    return lang === 'pt' ? `Vença ${req.mandate.pt} para liberar` : `Clear ${req.mandate.en} to unlock`;
  };

  return (
    <ComicSheet
      lang={lang}
      title={tText(UI_STRINGS.loadout, lang)}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="comic-btn-cream rounded-2xl px-5 font-display text-base cursor-pointer"
          >
            {tText(UI_STRINGS.done, lang)}
          </button>
          <button
            type="button"
            data-loadout-play-btn
            onClick={() => {
              onClose();
              onPlay();
            }}
            className="flex-1 comic-btn-gold rounded-2xl py-2.5 px-4 font-display text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-[#0d261e]" />
            <span>{tText(UI_STRINGS.playNow, lang)}</span>
          </button>
        </>
      }
    >
      {/* Map */}
      <div className="flex items-stretch gap-1.5">
        {openMaps.length > 1 && (
          <button
            type="button"
            onClick={() => cycleMap(-1)}
            aria-label={tText(UI_STRINGS.previousMap, lang)}
            className="comic-btn-cream rounded-xl w-11 inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <div
          data-map-card={mapDef.id}
          data-crowns={crowns}
          style={{ backgroundImage: `linear-gradient(90deg, rgba(13,38,30,0.92), rgba(13,38,30,0.38)), url(${mapDef.card})` }}
          className="flex-1 min-w-0 min-h-[60px] rounded-xl border-[3px] border-[#fde047] ring-2 ring-[#0d261e] bg-cover bg-center px-3 py-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#fde68a] leading-none">
              {tText(UI_STRINGS.map, lang)} {mapDef.order}
              {profile.clearedExpeditions.includes(mapDef.id) ? (lang === 'pt' ? ' • Ato I ✓' : ' • Act I ✓') : ''}
              {isMapCleared && crowns === 0 ? (lang === 'pt' ? ' • Ato II ✓' : ' • Act II ✓') : ''}
              {openMaps.length > 1 ? ` • ${openMaps.indexOf(mapDef.id) + 1}/${openMaps.length}` : ''}
            </div>
            <div className="font-display text-lg leading-tight text-white truncate">{mapDef.mandate[lang]}</div>
          </div>
          {crowns > 0 && (
            <span
              data-map-crowns={crowns}
              title={
                lang === 'pt'
                  ? `Mandato Difícil concluído com ${crowns}/3 pactos`
                  : `Hard Mandate cleared with ${crowns}/3 pacts`
              }
              className="shrink-0 rounded-lg bg-[#0d261e]/90 border-2 border-[#fde047] px-2 py-0.5 text-sm font-black tracking-wider text-[#fde047] leading-none shadow-[0_2px_0_#0d261e]"
            >
              {crownsText(crowns)}
            </span>
          )}
        </div>
        {openMaps.length > 1 && (
          <button
            type="button"
            onClick={() => cycleMap(1)}
            aria-label={tText(UI_STRINGS.nextMap, lang)}
            className="comic-btn-cream rounded-xl w-11 inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Hard Mandate pacts, per cleared map */}
      {isMapCleared && (
        <div
          data-pact-panel={mapDef.id}
          className="rounded-xl border-[2.5px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_2.5px_0_#0d261e] px-2 py-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider leading-none">
            <span className="inline-flex items-center gap-1 text-rose-800">
              <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tText(UI_STRINGS.hardMandate, lang)}</span>
            </span>
            <span
              className={`rounded-md px-1.5 py-[2px] text-[10px] font-black tabular-nums ${
                bonusPct > 0 ? 'bg-rose-700 text-[#fde047] border border-[#0d261e]' : 'text-[#3a5449]'
              }`}
            >
              {bonusPct > 0
                ? `${crownsText(pacts.length)} +${bonusPct}% ${lang === 'pt' ? 'pts & ✦' : 'score & ✦'}`
                : lang === 'pt'
                  ? '0/3 pactos'
                  : '0/3 pacts'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {PACTS.map((pact) => {
              const active = pacts.includes(pact.id);
              return (
                <button
                  key={pact.id}
                  type="button"
                  data-pact-toggle={pact.id}
                  aria-pressed={active}
                  title={tText(pact.description, lang)}
                  onClick={() => onTogglePact(mapDef.id, pact.id)}
                  className={`min-h-[40px] rounded-lg border-2 px-1 py-1 text-[10px] font-black leading-tight flex items-center justify-center gap-1 transition cursor-pointer ${
                    active
                      ? 'border-[#0d261e] bg-rose-600 text-white shadow-[0_2px_0_#0d261e]'
                      : 'border-[#0d261e]/45 bg-[#f4ebd4] text-[#1e3d31] hover:bg-[#fef3c7]'
                  }`}
                >
                  {pact.id === 'fast_enemies' && <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  {pact.id === 'tough_bosses' && <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  {pact.id === 'no_revive_hazards' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  <span>{tText(pact.shortLabel, lang)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Starting weapon */}
      <div className="rounded-2xl border-[2.5px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_3px_0_#0d261e] px-2.5 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider leading-none">
          <span className="text-emerald-900/80">{tText(UI_STRINGS.startingWeapon, lang)}</span>
          <span className="text-[#0d261e] truncate">{tText(WEAPONS_BY_ID[selectedStarter].name, lang)}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={tText(UI_STRINGS.startingWeapon, lang)}>
          {STARTER_WEAPONS.map((kit) => {
            const unlocked = isStarterWeaponUnlocked(kit.id, clearedMaps);
            const selected = selectedStarter === kit.id;
            const fullName = tText(WEAPONS_BY_ID[kit.id].name, lang);
            return (
              <button
                key={kit.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={!unlocked}
                title={unlocked || !kit.unlockedBy ? fullName : `${fullName} — ${unlockText(kit.unlockedBy)}`}
                onMouseEnter={() => {
                  if (!unlocked) setLockedPreviewId(kit.id);
                }}
                onClick={() => {
                  if (unlocked) {
                    setLockedPreviewId(null);
                    onSelectStarter(kit.id);
                  } else {
                    setLockedPreviewId(kit.id);
                  }
                }}
                className={`relative rounded-xl border-2 px-1 py-1.5 min-h-[60px] flex flex-col items-center justify-center gap-0.5 transition ${
                  selected
                    ? 'border-[#0d261e] bg-[#fde047] text-[#0d261e] shadow-[0_2px_0_#0d261e] ring-2 ring-[#0d261e]/25 cursor-pointer'
                    : unlocked
                      ? 'border-[#0d261e] bg-[#fffdf7] text-[#0d261e] hover:bg-[#fef3c7] shadow-[0_2px_0_#0d261e] active:translate-y-0.5 cursor-pointer'
                      : 'border-[#0d261e]/45 bg-[#e8dfc8] text-[#4b6158] cursor-not-allowed'
                }`}
              >
                <div className="relative">
                  <WeaponEmblem
                    id={kit.id}
                    className={`w-8 h-8 rounded-lg border-[1.5px] shadow-none p-0.5 ${unlocked ? '' : 'grayscale opacity-55'}`}
                  />
                  {!unlocked && (
                    <span
                      aria-hidden
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0d261e] text-[#fde047] grid place-items-center"
                    >
                      <Lock className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
                <span className={`text-[10px] font-black leading-[1.05] text-center max-w-full ${unlocked ? '' : 'opacity-70'}`}>
                  {tText(kit.shortName, lang)}
                </span>
              </button>
            );
          })}
        </div>
        {lockedDef && lockedReqMap && (
          <div className="flex items-center justify-center gap-1 text-[11px] font-extrabold text-[#365246] leading-tight text-center">
            <Lock className="w-3 h-3 shrink-0 text-amber-700" />
            <span>
              {tText(WEAPONS_BY_ID[lockedDef.id].name, lang)}: {unlockText(lockedReqMap.id)}
            </span>
          </div>
        )}
      </div>

      {/* Free Mandate (endless), unlocked by clearing Map 4 */}
      {clearedMaps.includes('congress') && (
        <button
          type="button"
          onClick={onToggleFreeMandate}
          aria-pressed={profile.freeMandate}
          className={`w-full rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-3 py-2 font-display text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            profile.freeMandate ? 'bg-violet-300 text-[#0d261e]' : 'bg-[#fffaf0] text-[#0d261e]/80'
          }`}
        >
          <InfinityIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          {tText(UI_STRINGS.freeMandate, lang)}
          <span className="rounded-md bg-[#0d261e] px-1.5 text-[10px] font-black text-[#fde047]">
            {profile.freeMandate ? 'ON' : 'OFF'}
          </span>
        </button>
      )}
    </ComicSheet>
  );
}
