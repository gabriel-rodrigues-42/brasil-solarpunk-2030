import { useState } from 'react';
import { AlertTriangle, Compass, Flame, Infinity as InfinityIcon, Lock, Play, Skull, Swords, Wind } from 'lucide-react';
import { ComicSheet } from './ComicSheet';
import { WeaponEmblem } from './GameIcons';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { MAPS, MAP_LADDER, isMapUnlocked, type MapId } from '../data/maps';
import { STARTER_WEAPONS, isStarterWeaponUnlocked, type StarterWeaponId } from '../data/rewards';
import { PACTS, crownsText, pactBonusPct, type PactId } from '../data/pacts';
import { WEAPONS_BY_ID } from '../data/weapons';
import type { PlayerProfile } from '../services/storage';
import type { GameMode } from '../game/expedition/types';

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
  /** Replay mode picker: only offered once the selected map's Act I is cleared. */
  selectedAct: GameMode;
  arenaUnlocked: boolean;
  onSelectAct: (act: GameMode) => void;
  heroicExpedition?: boolean;
  onToggleHeroicExpedition?: () => void;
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
  selectedAct,
  arenaUnlocked,
  onSelectAct,
  heroicExpedition = false,
  onToggleHeroicExpedition,
}: LoadoutSheetProps) {
  const [lockedPreviewId, setLockedPreviewId] = useState<StarterWeaponId | null>(null);
  const [lockedMapHint, setLockedMapHint] = useState<MapId | null>(null);
  const [activePactInfoId, setActivePactInfoId] = useState<PactId | null>(null);

  const mapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;
  const isMapCleared = clearedMaps.includes(mapDef.id);
  const pacts = isMapCleared ? (profile.selectedPactsByMap[mapDef.id] ?? []) : [];
  const bonusPct = pactBonusPct(pacts);

  const part1Maps = MAP_LADDER.slice(0, 4);
  const part2Maps = MAP_LADDER.slice(4, 8);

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

  const renderChapterCard = (id: MapId) => {
    const def = MAPS[id];
    const unlocked = isMapUnlocked(id, clearedMaps, profile.clearedExpeditions);
    const selected = mapDef.id === id;
    const act1Done = profile.clearedExpeditions.includes(id);
    const act2Done = clearedMaps.includes(id);
    const c = profile.mapCrowns[id] ?? 0;

    return (
      <button
        key={id}
        type="button"
        data-map-card={id}
        data-crowns={c}
        aria-pressed={selected}
        aria-disabled={!unlocked}
        onClick={() => {
          if (unlocked) {
            setLockedMapHint(null);
            onSelectMap(id);
          } else {
            setLockedMapHint(id);
          }
        }}
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(13,38,30,${unlocked ? 0.25 : 0.72}), rgba(13,38,30,0.92)), url(${def.card})`,
        }}
        className={`relative min-h-[68px] rounded-xl bg-cover bg-center px-2 py-1.5 text-left flex flex-col justify-between transition ${
          selected
            ? 'border-[3px] border-[#fde047] ring-2 ring-[#0d261e] shadow-[0_3px_0_#0d261e] cursor-pointer'
            : unlocked
              ? 'border-2 border-[#0d261e] hover:border-[#fde047] shadow-[0_2px_0_#0d261e] cursor-pointer'
              : 'border-2 border-[#0d261e]/50 grayscale opacity-75 cursor-not-allowed'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="rounded bg-[#0d261e]/85 px-1.5 py-[1px] text-[9px] font-black uppercase tracking-wider text-[#fde68a]">
            {def.order}/8
          </span>
          <span className="inline-flex items-center gap-0.5 text-[9px] font-black">
            {!unlocked ? (
              <Lock className="w-3 h-3 text-[#fde047]" />
            ) : (
              <>
                {act1Done && (
                  <span className="rounded bg-emerald-400/95 px-1 text-[#0d261e]" title="Act I">
                    I✓
                  </span>
                )}
                {act2Done && (
                  <span className="rounded bg-amber-300/95 px-1 text-[#0d261e]" title="Act II">
                    {c > 0 ? crownsText(c) : 'II★'}
                  </span>
                )}
              </>
            )}
          </span>
        </div>
        <div className="min-w-0">
          <div className="font-display text-[12px] leading-tight text-white truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
            {def.cityName}
          </div>
          <div className="text-[9px] font-extrabold text-emerald-100/90 truncate leading-tight">
            {def.mandate[lang]}
          </div>
        </div>
      </button>
    );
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
      {/* 8-Chapter Brazilian Biome Grid (Part I: Maps 1–4 & Part II: Maps 5–8) */}
      <div className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-emerald-950/80">
            <span>{lang === 'pt' ? 'Parte I • O Mandato (Mapas 1–4)' : 'Part I • The Mandate (Maps 1–4)'}</span>
            <span className="text-[#0d261e]">{mapDef.cityName}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">{part1Maps.map(renderChapterCard)}</div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-900/85">
            <span>
              {lang === 'pt'
                ? 'Parte II • Brasil 2030 nos Biomas (Mapas 5–8)'
                : 'Part II • Brasil 2030 Biomes (Maps 5–8)'}
            </span>
            <span>
              {clearedMaps.length}/{MAP_LADDER.length} ★
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">{part2Maps.map(renderChapterCard)}</div>
        </div>

        {lockedMapHint && !isMapUnlocked(lockedMapHint, clearedMaps, profile.clearedExpeditions) && (
          <div className="flex items-center justify-center gap-1 text-[11px] font-extrabold text-[#365246] leading-tight text-center">
            <Lock className="w-3 h-3 shrink-0 text-amber-700" />
            <span>
              {MAPS[lockedMapHint].cityName}:{' '}
              {unlockText(MAP_LADDER[Math.max(0, MAP_LADDER.indexOf(lockedMapHint) - 1)])}
            </span>
          </div>
        )}
      </div>

      {/* Mode picker (replays): Act I ARPG Expedition or Act II Roguelite Mandate on the selected chapter */}
      {arenaUnlocked && (
        <div data-mode-picker className="space-y-1.5">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-950/80">
            {lang === 'pt' ? `Modo • ${mapDef.cityName}` : `Mode • ${mapDef.cityName}`}
          </div>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
            {(
              [
                {
                  act: 'expedition',
                  icon: Compass,
                  top: 'ARPG',
                  label: lang === 'pt' ? 'Ato I • Expedição' : 'Act I • Expedition',
                },
                {
                  act: 'arena',
                  icon: Swords,
                  top: 'Roguelite',
                  label: lang === 'pt' ? 'Ato II • Mandato' : 'Act II • Mandate',
                },
              ] as const
            ).map(({ act, icon: Icon, top, label }) => {
              const on = selectedAct === act;
              return (
                <button
                  key={act}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-act-tab={act}
                  data-gp-tab="true"
                  data-gp-tab-active={on ? 'true' : 'false'}
                  onClick={() => onSelectAct(act)}
                  className={`rounded-xl border-[2.5px] border-[#0d261e] px-2.5 py-2 text-left flex items-center gap-2 cursor-pointer transition shadow-[0_2.5px_0_#0d261e] ${
                    on
                      ? act === 'expedition'
                        ? 'bg-gradient-to-b from-[#6ee7b7] to-[#10b981] text-[#051410]'
                        : 'bg-gradient-to-b from-[#fef08a] to-[#facc15] text-[#051410]'
                      : 'bg-[#fffaf0] text-[#1d4537] hover:bg-[#fef3c7]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[9px] font-black uppercase tracking-wider leading-none opacity-75">
                      {top}
                    </span>
                    <span className="block text-xs font-black leading-tight truncate">{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {selectedAct === 'expedition' && onToggleHeroicExpedition && (
            <button
              type="button"
              role="switch"
              data-heroic-toggle
              aria-checked={heroicExpedition}
              onClick={onToggleHeroicExpedition}
              className={`w-full rounded-xl border-[2.5px] border-[#0d261e] px-3 py-1.5 text-[11px] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition shadow-[0_2px_0_#0d261e] ${
                heroicExpedition
                  ? 'bg-gradient-to-r from-[#881337] via-[#9f1239] to-[#b45309] text-[#fef08a]'
                  : 'bg-[#fffaf0] text-[#1d4537] hover:bg-[#fef3c7]'
              }`}
            >
              <Flame
                className={`w-3.5 h-3.5 shrink-0 ${heroicExpedition ? 'text-[#facc15]' : 'text-rose-600'}`}
                aria-hidden
              />
              <span className="truncate">
                {heroicExpedition
                  ? lang === 'pt'
                    ? 'Heróico ATIVO • +35% Ameaça • 2× Fragmentos'
                    : 'Heroic ON • +35% Threat • 2× Shards'
                  : lang === 'pt'
                    ? 'Modo Heróico (2× Fragmentos)'
                    : 'Heroic Mode (2× Shards)'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Hard Mandate pacts (7 combinable pacts), per cleared map */}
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
                  ? `0/${PACTS.length} pactos`
                  : `0/${PACTS.length} pacts`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {PACTS.map((pact) => {
              const active = pacts.includes(pact.id);
              return (
                <button
                  key={pact.id}
                  type="button"
                  data-pact-toggle={pact.id}
                  aria-pressed={active}
                  title={tText(pact.description, lang)}
                  onMouseEnter={() => setActivePactInfoId(pact.id)}
                  onFocus={() => setActivePactInfoId(pact.id)}
                  onClick={() => {
                    setActivePactInfoId(pact.id);
                    onTogglePact(mapDef.id, pact.id);
                  }}
                  className={`min-h-[38px] rounded-lg border-2 px-2 py-1 text-[10.5px] font-black leading-tight flex items-center justify-start gap-1.5 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#0d261e] bg-rose-600 text-white shadow-[0_2px_0_#0d261e]'
                      : 'border-[#0d261e]/45 bg-[#f4ebd4] text-[#1e3d31] hover:bg-[#fef3c7]'
                  }`}
                >
                  {pact.id === 'fast_enemies' ? (
                    <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : pact.id === 'tough_bosses' ? (
                    <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : pact.id === 'no_revive_hazards' ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span aria-hidden="true" className="shrink-0">
                      {pact.icon}
                    </span>
                  )}
                  <span className="whitespace-normal break-words">{tText(pact.shortLabel, lang)}</span>
                </button>
              );
            })}
          </div>
          {(() => {
            const infoId = activePactInfoId ?? pacts[pacts.length - 1] ?? null;
            const info = infoId ? PACTS.find((p) => p.id === infoId) : null;
            if (!info) return null;
            return (
              <div className="rounded-lg bg-[#f4ebd4]/80 border border-[#0d261e]/25 px-2 py-1 text-[10.5px] font-bold text-[#1e3d31] leading-snug">
                <span className="font-black text-[#0d261e]">{tText(info.name, lang)}:</span>{' '}
                {tText(info.description, lang)}
              </div>
            );
          })()}
        </div>
      )}

      {/* Starting weapon (8 unlockable starters across the 8 chapters) */}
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
                className={`relative rounded-xl border-2 px-1 py-1.5 min-h-[56px] flex flex-col items-center justify-center gap-0.5 transition ${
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
                    className={`w-7 h-7 rounded-lg border-[1.5px] shadow-none p-0.5 ${unlocked ? '' : 'grayscale opacity-55'}`}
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
                <span
                  className={`text-[9.5px] font-black leading-[1.05] text-center max-w-full truncate ${unlocked ? '' : 'opacity-70'}`}
                >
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
