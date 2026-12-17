import { useState } from 'react';
import { WEAPONS_BY_ID, type WeaponId } from '../data/weapons';
import { PASSIVES_BY_ID, type PassiveId } from '../data/passives';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { LAWS_BY_ID, type LawId } from '../data/laws';
import type { CosmeticId } from '../data/cosmetics';
import { assetUrl } from '../services/assetUrl';

interface IconProps {
  className?: string;
}

export type HeroPortraitMood = 'determined' | 'resolute' | 'victory' | 'coach';

const PORTRAIT_SRC: Record<HeroPortraitMood, string> = {
  determined: assetUrl('/assets/portraits/gabriel_determined.webp'),
  resolute: assetUrl('/assets/portraits/gabriel_resolute.webp'),
  victory: assetUrl('/assets/portraits/gabriel_victory.webp'),
  coach: assetUrl('/assets/portraits/gabriel_coach.webp'),
};

const PORTRAIT_BG: Record<HeroPortraitMood, string> = {
  determined: 'from-amber-300 via-yellow-200 to-emerald-300',
  resolute: 'from-orange-300 via-amber-200 to-rose-200',
  victory: 'from-yellow-300 via-lime-200 to-emerald-300',
  coach: 'from-emerald-300 via-teal-200 to-sky-200',
};

/** Illustrated Comic Bust Portrait Badge of Gabriel for modal headers */
export function HeroPortraitBadge({
  mood,
  className = 'w-16 h-16 sm:w-20 sm:h-20',
}: {
  mood: HeroPortraitMood;
  className?: string;
}) {
  return (
    <div
      className={`relative shrink-0 rounded-2xl bg-gradient-to-br ${PORTRAIT_BG[mood]} border-[3px] border-[#0d261e] shadow-[3px_4px_0_#0d261e] overflow-hidden ${className}`}
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#0d261e 1.2px, transparent 1.2px)',
          backgroundSize: '7px 7px',
        }}
      />
      <img
        src={PORTRAIT_SRC[mood]}
        alt="Gabriel"
        draggable={false}
        className="relative z-10 w-full h-full object-contain object-bottom scale-[1.08] translate-y-0.5 select-none"
      />
    </div>
  );
}

/** Custom hand-illustrated Comic-Solarpunk WebP icons */
export function GratitudeCrestIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <img
      src={assetUrl('/assets/icons/icon_gratitude.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className={`object-contain select-none inline-block ${className}`}
    />
  );
}

/** The run's main meter icon: the Solarpunk sun, or Map 3's "Floresta em pé" badge. */
export function MeterIcon({ icon, className = 'w-5 h-5' }: { icon: 'sun' | 'forest' | 'votes'; className?: string }) {
  if (icon === 'votes') {
    return (
      <img
        src={assetUrl('/assets/maps/congress/icon_votos.webp')}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className={`object-contain select-none ${className}`}
      />
    );
  }
  if (icon === 'forest') {
    return (
      <img
        src={assetUrl('/assets/maps/fire/icon_floresta_em_pe.webp')}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className={`object-contain select-none ${className}`}
      />
    );
  }
  return <SolarpunkSunIcon className={className} />;
}

export function SolarpunkSunIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <img
      src={assetUrl('/assets/icons/hud_mutirao.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className={`object-contain select-none inline-block ${className}`}
    />
  );
}

export type HudActionIconKind = 'heal' | 'allies' | 'law' | 'mutirao';

const HUD_ICON_SRC: Record<HudActionIconKind, string> = {
  heal: assetUrl('/assets/icons/hud_heal.webp'),
  allies: assetUrl('/assets/icons/hud_allies.webp'),
  law: assetUrl('/assets/icons/hud_law.webp'),
  mutirao: assetUrl('/assets/icons/hud_mutirao.webp'),
};

export function HudActionComicIcon({ kind, className = 'w-7 h-7' }: { kind: HudActionIconKind; className?: string }) {
  return (
    <img
      src={HUD_ICON_SRC[kind]}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`object-contain select-none drop-shadow-[0_2px_0_rgba(13,38,30,0.45)] ${className}`}
    />
  );
}

const WEAPON_ICON_META: Record<WeaponId, { src?: string; tray: string }> = {
  solar_pulse: { src: assetUrl('/assets/icons/weapon_solar_pulse.webp'), tray: 'bg-amber-200' },
  transparency_beam: { src: assetUrl('/assets/icons/weapon_transparency_beam.webp'), tray: 'bg-sky-200' },
  dumont_blades: { src: assetUrl('/assets/icons/weapon_dumont_blades.webp'), tray: 'bg-emerald-200' },
  civic_nova: { src: assetUrl('/assets/icons/weapon_civic_nova.webp'), tray: 'bg-lime-200' },
  photovoltaic_cannon: { src: assetUrl('/assets/icons/weapon_photovoltaic_cannon.webp'), tray: 'bg-orange-200' },
  ciclovia_solar: { src: assetUrl('/assets/icons/weapon_ciclovia_solar.webp'), tray: 'bg-yellow-200' },
  seed_bomb: { src: assetUrl('/assets/icons/weapon_seed_bomb.webp'), tray: 'bg-lime-200' },
  aviao_tanque: { src: assetUrl('/assets/icons/weapon_aviao_tanque.webp'), tray: 'bg-sky-200' },
  caneta_reforma: { src: assetUrl('/assets/icons/weapon_caneta_reforma.webp'), tray: 'bg-emerald-200' },
  // Phase 5 — 9 new weapons (crisp comic icon trays with emoji emblem)
  turbina_sertaneja: { tray: 'bg-amber-200' },
  drones_tuiuiu: { tray: 'bg-teal-200' },
  bonde_solar: { tray: 'bg-emerald-200' },
  arco_hidrossolar: { tray: 'bg-sky-200' },
  catavento_cerrado: { tray: 'bg-yellow-200' },
  rede_mangue: { tray: 'bg-cyan-200' },
  pulso_agrofloresta: { tray: 'bg-lime-200' },
  escudo_prisma: { tray: 'bg-violet-200' },
  coro_popular: { tray: 'bg-rose-200' },
};

export function WeaponEmblem({ id, className = 'w-12 h-12' }: { id: WeaponId; className?: string }) {
  const [failed, setFailed] = useState(false);
  const meta = WEAPON_ICON_META[id];
  const def = WEAPONS_BY_ID[id];
  const showEmoji = !meta.src || failed;
  return (
    <div
      className={`shrink-0 rounded-2xl ${meta.tray} border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] p-1 flex items-center justify-center ${className}`}
    >
      {showEmoji ? (
        <span aria-hidden="true" className="text-[1.15em] leading-none select-none">
          {def.icon}
        </span>
      ) : (
        <img
          src={meta.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      )}
    </div>
  );
}

/** Weapon emblem + (evolved) name + level/★ chip, used by the HUD arsenal strip and the pause loadout. */
export function WeaponChip({
  id,
  level,
  evolved,
  lang,
  className = '',
  emblemClassName = 'w-5 h-5 rounded-md border-[1.5px] shadow-none p-0.5',
}: {
  id: WeaponId;
  level: number;
  evolved: boolean;
  lang: Lang;
  className?: string;
  emblemClassName?: string;
}) {
  const def = WEAPONS_BY_ID[id];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0d261e] text-xs font-extrabold text-[#0d261e] ${className}`}
    >
      <WeaponEmblem id={id} className={emblemClassName} />
      <span>{tText(evolved && def.evolution ? def.evolution.name : def.name, lang)}</span>
      <span className="text-emerald-800 font-black">{evolved ? '★' : `${tText(UI_STRINGS.level, lang)}${level}`}</span>
    </span>
  );
}

const LAW_ICON_META: Record<LawId, { src?: string; tray: string }> = {
  cartorio_digital: { src: assetUrl('/assets/icons/law_digital_gov.webp'), tray: 'bg-emerald-200' },
  sistema_brasil: { src: assetUrl('/assets/icons/law_civic_shield.webp'), tray: 'bg-sky-200' },
  desafio_dumont: { src: assetUrl('/assets/icons/law_metro_mobility.webp'), tray: 'bg-amber-200' },
  transparencia_radical: { src: assetUrl('/assets/icons/law_open_budget.webp'), tray: 'bg-yellow-200' },
  energia_solar: { src: assetUrl('/assets/icons/law_sponge_city.webp'), tray: 'bg-amber-100' },
  reindustrializacao_verde: { src: assetUrl('/assets/icons/law_green_industry.webp'), tray: 'bg-teal-200' },
  educacao_aberta: { src: assetUrl('/assets/icons/law_housing.webp'), tray: 'bg-indigo-200' },
  cerrado_vivo: { src: assetUrl('/assets/icons/law_green_street.webp'), tray: 'bg-lime-200' },
  orcamento_participativo: { src: assetUrl('/assets/icons/law_orcamento_participativo.webp'), tray: 'bg-amber-200' },
  corredores_verdes: { src: assetUrl('/assets/icons/law_corredores_verdes.webp'), tray: 'bg-emerald-200' },
  drenagem_urbana: { src: assetUrl('/assets/icons/law_drenagem_urbana.webp'), tray: 'bg-sky-200' },
  protecao_mangues: { src: assetUrl('/assets/icons/law_protecao_mangues.webp'), tray: 'bg-teal-200' },
  brigadas_florestais: { src: assetUrl('/assets/icons/law_brigadas_florestais.webp'), tray: 'bg-sky-200' },
  rastreabilidade_mineral: { src: assetUrl('/assets/icons/law_rastreabilidade_mineral.webp'), tray: 'bg-amber-200' },
  transparencia_ativa: { src: assetUrl('/assets/icons/law_transparencia_ativa.webp'), tray: 'bg-yellow-200' },
  regulacao_lobby: { src: assetUrl('/assets/icons/law_regulacao_lobby.webp'), tray: 'bg-violet-200' },
  // Phase 5 — Maps 5–8 + 8 national laws
  cisternas_agrivoltaicas: { tray: 'bg-amber-200' },
  arrendamento_eolico: { tray: 'bg-yellow-200' },
  estatuto_pantanal: { tray: 'bg-teal-200' },
  corredores_ecologicos: { tray: 'bg-cyan-200' },
  tarifa_zero_vlt: { tray: 'bg-emerald-200' },
  encostas_vivas: { tray: 'bg-lime-200' },
  rede_limpa_integrada: { tray: 'bg-sky-200' },
  ciencia_aberta: { tray: 'bg-violet-200' },
  agricultura_regenerativa: { tray: 'bg-yellow-200' },
  saneamento_universal: { tray: 'bg-cyan-200' },
  bioeconomia_nativa: { tray: 'bg-emerald-200' },
  dados_abertos_ia: { tray: 'bg-indigo-200' },
  cultura_viva: { tray: 'bg-rose-200' },
  cooperativas_solares: { tray: 'bg-amber-200' },
  saude_preventiva: { tray: 'bg-teal-200' },
  ferrovias_verdes: { tray: 'bg-sky-200' },
};

export function LawEmblem({ id, className = 'w-11 h-11' }: { id: LawId; className?: string }) {
  const [failed, setFailed] = useState(false);
  const meta = LAW_ICON_META[id];
  const def = LAWS_BY_ID[id];
  const showEmoji = !meta.src || failed;
  return (
    <div
      className={`shrink-0 rounded-2xl ${meta.tray} border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] p-1 flex items-center justify-center ${className}`}
    >
      {showEmoji ? (
        <span aria-hidden="true" className="text-[1.15em] leading-none select-none">
          {def.icon}
        </span>
      ) : (
        <img
          src={meta.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      )}
    </div>
  );
}

const PASSIVE_TRAY: Record<PassiveId, string> = {
  cafezinho: 'bg-amber-200',
  bandeira: 'bg-emerald-200',
  ima_feira: 'bg-rose-200',
  espirito_mutirao: 'bg-yellow-200',
  havaianas: 'bg-sky-200',
  colete: 'bg-orange-200',
  chapeu_solar: 'bg-amber-200',
  terere: 'bg-emerald-200',
  bussola_cerrado: 'bg-sky-200',
  fita_bonfim: 'bg-pink-200',
  rede_balanco: 'bg-teal-200',
  chimarrao: 'bg-lime-200',
};

/** Hand-drawn comic passive emblem (96×96 WebP) with graceful emoji fallback if the image fails. */
export function PassiveEmblem({
  id,
  className = 'w-12 h-12',
  bare = false,
}: {
  id: PassiveId;
  className?: string;
  /** Render only the raw icon (for inline hints) without the comic tray border. */
  bare?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const def = PASSIVES_BY_ID[id];
  const showEmoji = !def.iconSrc || failed;
  if (bare) {
    return showEmoji ? (
      <span aria-hidden="true" className={className}>
        {def.icon}
      </span>
    ) : (
      <img
        src={def.iconSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        onError={() => setFailed(true)}
        className={`object-contain select-none ${className}`}
      />
    );
  }
  return (
    <div
      className={`shrink-0 rounded-2xl ${PASSIVE_TRAY[id]} border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] p-1 flex items-center justify-center ${className}`}
    >
      {showEmoji ? (
        <span aria-hidden="true" className="text-2xl leading-none select-none">
          {def.icon}
        </span>
      ) : (
        <img
          src={def.iconSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      )}
    </div>
  );
}

export function CosmeticEmblem({ id, className = 'w-10 h-10' }: { id: CosmeticId; className?: string }) {
  const colors: Record<CosmeticId, [string, string]> = {
    default: ['#059669', '#FACC15'],
    ipe_cape: ['#CA8A04', '#FEF08A'],
    cerrado_visor: ['#0284C7', '#7DD3FC'],
    solar_aura: ['#16A34A', '#FDE047'],
    mandato_dourado: ['#B45309', '#FDE047'],
  };
  const [c1, c2] = colors[id];
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none">
      <circle cx="20" cy="20" r="16.5" fill={c1} stroke="#0d261e" strokeWidth="3" />
      <polygon points="20,8 31,20 20,32 9,20" fill={c2} stroke="#0d261e" strokeWidth="2.2" />
      <circle cx="20" cy="20" r="3.8" fill="#FFFFFF" />
    </svg>
  );
}
