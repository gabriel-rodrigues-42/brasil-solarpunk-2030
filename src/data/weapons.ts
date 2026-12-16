import type { LocalizedText } from '../i18n/translations';
import type { LawId } from './laws';
import type { PassiveId } from './passives';

export type WeaponId =
  | 'solar_pulse'
  | 'transparency_beam'
  | 'dumont_blades'
  | 'civic_nova'
  | 'photovoltaic_cannon'
  | 'ciclovia_solar'
  | 'seed_bomb'
  | 'aviao_tanque'
  | 'caneta_reforma'
  // Phase 5 — 4 Maps 5–8 reward weapons + 5 new Brazilian Solarpunk weapons (9 -> 18)
  | 'turbina_sertaneja'
  | 'drones_tuiuiu'
  | 'bonde_solar'
  | 'arco_hidrossolar'
  | 'catavento_cerrado'
  | 'rede_mangue'
  | 'pulso_agrofloresta'
  | 'escudo_prisma'
  | 'coro_popular';

export interface WeaponEvolutionDef {
  /** Evolves at max level with EITHER this law passed (civic route) OR this passive owned (build route). */
  requiredLaw: LawId;
  pairedPassive: PassiveId;
  name: LocalizedText;
  description: LocalizedText;
}

export interface WeaponDef {
  id: WeaponId;
  icon: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
  upgradeDesc: LocalizedText;
  maxLevel: number;
  baseDamage: number;
  baseCooldownMs: number;
  evolution?: WeaponEvolutionDef;
  /** Only offered once this map has been cleared (a map reward, kept for every map). */
  unlockedBy?: string;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'solar_pulse',
    icon: '⚡',
    color: '#fde047',
    name: { pt: 'Pulso Solar', en: 'Solar Pulse' },
    description: {
      pt: 'Dispara rajadas rápidas de energia solar no inimigo mais próximo.',
      en: 'Fires crisp golden solar bolts at the nearest enemy.',
    },
    upgradeDesc: {
      pt: '+16% dano, mais cadência e projéteis extras nos níveis 2 e 4.',
      en: '+16% damage, faster fire rate & extra bolts at Lv.2 and Lv.4.',
    },
    maxLevel: 5,
    baseDamage: 18,
    baseCooldownMs: 490,
    evolution: {
      requiredLaw: 'sistema_brasil',
      pairedPassive: 'cafezinho',
      name: { pt: 'Rede Elétrica Nacional', en: 'National Solar Grid' },
      description: {
        pt: 'EVOLUÇÃO (Sistema Brasil): Cada raio salta em cadeia elétrica para 2 inimigos próximos!',
        en: 'EVOLUTION (Sistema Brasil): Every bolt chains solar lightning to 2 nearby enemies!',
      },
    },
  },
  {
    id: 'transparency_beam',
    icon: '🔦',
    color: '#38bdf8',
    name: { pt: 'Raio de Transparência', en: 'Transparency Beam' },
    description: {
      pt: 'Perfura fileiras inteiras de lobistas e mercenários com luz limpa.',
      en: 'Pierces straight through lines of lobbyists and mercenaries.',
    },
    upgradeDesc: {
      pt: '+30% dano perfurante, maior alcance e disparo duplo.',
      en: '+30% piercing damage, wider reach & multi-beam volley.',
    },
    maxLevel: 5,
    baseDamage: 38,
    baseCooldownMs: 1320,
    evolution: {
      requiredLaw: 'transparencia_radical',
      pairedPassive: 'ima_feira',
      name: { pt: 'Portal da Transparência', en: 'Open Transparency Portal' },
      description: {
        pt: 'EVOLUÇÃO (Brasil Responde): Inimigos atingidos ficam EXPOSTOS e recebem +30% de dano!',
        en: 'EVOLUTION (Brasil Responde): Hit enemies are EXPOSED, taking +30% bonus damage!',
      },
    },
  },
  {
    id: 'dumont_blades',
    icon: '🛸',
    color: '#34d399',
    name: { pt: 'Drones Dumont', en: 'Dumont Orbit Drones' },
    description: {
      pt: 'Drones modulares orbitam Gabriel fatiando quem chegar perto.',
      en: 'Modular drones orbit Gabriel, slicing any threat that gets close.',
    },
    upgradeDesc: {
      pt: '+1 drone em órbita, rotação mais rápida e mais dano.',
      en: '+1 orbiting drone, faster spin speed & higher damage.',
    },
    maxLevel: 5,
    baseDamage: 30,
    baseCooldownMs: 0,
    evolution: {
      requiredLaw: 'desafio_dumont',
      pairedPassive: 'havaianas',
      name: { pt: 'Frota Dumont Turbo', en: 'Dumont Turbo Fleet' },
      description: {
        pt: 'EVOLUÇÃO (Desafio Dumont): +2 drones dourados ultrarrápidos com aura solar de impacto!',
        en: 'EVOLUTION (Dumont Challenge): +2 ultra-fast golden drones with blazing solar impact!',
      },
    },
  },
  {
    id: 'civic_nova',
    icon: '💥',
    color: '#4ade80',
    name: { pt: 'Onda Cívica', en: 'Civic Shockwave' },
    description: {
      pt: 'Explode uma onda de energia verde-dourada que empurra cercos.',
      en: 'Emits an expanding green-gold shockwave that blasts back swarms.',
    },
    upgradeDesc: {
      pt: 'Raio maior, empurrão mais forte e recarga mais rápida.',
      en: 'Larger radius, stronger knockback & shorter cooldown.',
    },
    maxLevel: 5,
    baseDamage: 36,
    baseCooldownMs: 2450,
    evolution: {
      requiredLaw: 'educacao_aberta',
      pairedPassive: 'espirito_mutirao',
      name: { pt: 'Onda do Mutirão', en: 'Mutirão Wave' },
      description: {
        pt: 'EVOLUÇÃO: Onda 25% maior que cura 4 de vida a cada pulso!',
        en: 'EVOLUTION: 25% wider wave that heals you 4 HP every pulse!',
      },
    },
  },
  {
    id: 'photovoltaic_cannon',
    icon: '☀️',
    color: '#fb923c',
    name: { pt: 'Canhão Fotovoltaico', en: 'Photovoltaic Mortar' },
    description: {
      pt: 'Lança esferas solares explosivas que limpam grupos de mercenários.',
      en: 'Launches explosive solar shells that clear mercenary squads.',
    },
    upgradeDesc: {
      pt: 'Explosão maior, +30% dano em área e projéteis extras.',
      en: 'Bigger blast radius, +30% AoE damage & extra shells.',
    },
    maxLevel: 5,
    baseDamage: 50,
    baseCooldownMs: 1900,
    evolution: {
      requiredLaw: 'energia_solar',
      pairedPassive: 'bandeira',
      name: { pt: 'Usina Solar Móvel', en: 'Mobile Solar Plant' },
      description: {
        pt: 'EVOLUÇÃO: +1 esfera por disparo e explosões 20% maiores!',
        en: 'EVOLUTION: +1 shell per volley and 20% bigger blasts!',
      },
    },
  },
  {
    id: 'ciclovia_solar',
    icon: '🚲',
    color: '#facc15',
    name: { pt: 'Ciclovia Solar', en: 'Solar Bike Lane' },
    description: {
      pt: 'Gabriel deixa um rastro de ciclovia brilhante que queima quem atravessa.',
      en: 'Gabriel leaves a glowing bike-lane trail that burns enemies who cross it.',
    },
    upgradeDesc: {
      pt: '+25% dano por segundo e rastro mais longo.',
      en: '+25% damage per second and a longer trail.',
    },
    maxLevel: 5,
    baseDamage: 24,
    baseCooldownMs: 120,
    evolution: {
      requiredLaw: 'reindustrializacao_verde',
      pairedPassive: 'colete',
      name: { pt: 'Malha Cicloviária', en: 'Bike-Lane Network' },
      description: {
        pt: 'EVOLUÇÃO: Rastro 30% mais largo com +60% de dano!',
        en: 'EVOLUTION: 30% wider trail with +60% damage!',
      },
    },
  },
  {
    id: 'seed_bomb',
    icon: '🌱',
    color: '#84cc16',
    name: { pt: 'Bomba de Sementes', en: 'Seed Bomb' },
    description: {
      pt: 'Arremessa bombas de sementes que explodem em raízes e prendem inimigos por 1,5 s.',
      en: 'Lobs seed bombs that burst into roots, holding enemies in place for 1.5 s.',
    },
    upgradeDesc: {
      pt: '+25% dano, explosão maior e bombas extras nos níveis 3 e 5.',
      en: '+25% damage, bigger burst & extra bombs at Lv.3 and Lv.5.',
    },
    maxLevel: 5,
    baseDamage: 34,
    baseCooldownMs: 2600,
    evolution: {
      requiredLaw: 'cerrado_vivo',
      pairedPassive: 'bandeira',
      name: { pt: 'Reflorestamento Relâmpago', en: 'Flash Reforestation' },
      description: {
        pt: 'EVOLUÇÃO: +1 bomba e raízes que prendem por 2,5 s!',
        en: 'EVOLUTION: +1 bomb and roots that hold for 2.5 s!',
      },
    },
  },
  {
    id: 'aviao_tanque',
    icon: '✈️',
    color: '#38bdf8',
    name: { pt: 'Avião-Tanque', en: 'Water Bomber' },
    description: {
      pt: 'Um avião de combate a incêndio despeja uma cortina d\'água em linha: dano em quem estiver nela e apaga todo fogo que cruzar.',
      en: 'A firefighting plane drops a water curtain in a line: damages everything under it and puts out every fire it crosses.',
    },
    upgradeDesc: {
      pt: '+25% dano, cortina mais larga e passadas mais frequentes.',
      en: '+25% damage, a wider curtain and more frequent passes.',
    },
    maxLevel: 5,
    baseDamage: 60,
    baseCooldownMs: 5200,
    unlockedBy: 'fire',
    evolution: {
      requiredLaw: 'brigadas_florestais',
      pairedPassive: 'colete',
      name: { pt: 'Esquadrilha da Chuva', en: 'Rain Squadron' },
      description: {
        pt: 'EVOLUÇÃO (Brigadas Florestais): Dois aviões cruzam em X e deixam poças de chuva por 4 s que desaceleram inimigos (−40%) e apagam o fogo!',
        en: 'EVOLUTION (Forest Brigades): Two water bombers cross in an X and leave 4 s rain puddles that slow enemies (−40%) and put out fires!',
      },
    },
  },
  {
    id: 'caneta_reforma',
    icon: '🖋️',
    color: '#34d399',
    name: { pt: 'Caneta da Reforma', en: 'Reform Pen' },
    description: {
      pt: 'A caneta carimba LEI no grupo mais denso de inimigos: dano em área e atordoa por um instante.',
      en: 'The pen stamps LAW on the densest group of enemies: area damage and a brief stun.',
    },
    upgradeDesc: {
      pt: '+25% dano, carimbo maior e mais frequente.',
      en: '+25% damage, a bigger and more frequent stamp.',
    },
    maxLevel: 5,
    baseDamage: 48,
    baseCooldownMs: 3000,
    unlockedBy: 'congress',
    evolution: {
      requiredLaw: 'transparencia_ativa',
      pairedPassive: 'espirito_mutirao',
      name: { pt: 'Canetada Final', en: 'Final Stamp' },
      description: {
        pt: 'EVOLUÇÃO (Transparência Ativa): Carimba os 2 grupos mais densos, prende por 1,1 s e inimigos derrotados rendem Gratidão extra!',
        en: 'EVOLUTION (Active Transparency): Stamps the 2 densest spots, roots enemies for 1.1 s, and enemies it defeats drop extra Gratitude!',
      },
    },
  },
  // ── Phase 5: Maps 5–8 Reward Weapons ───────────────────────────────────────
  {
    id: 'turbina_sertaneja',
    icon: '🌬️',
    color: '#f59e0b',
    name: { pt: 'Turbina Sertaneja', en: 'Sertão Wind Turbine' },
    description: {
      pt: 'Dispara hélices eólicas bumerangue que varrem hordas e retornam para Gabriel.',
      en: 'Hurls wind-turbine boomerangs that sweep through hordes and return.',
    },
    upgradeDesc: {
      pt: '+24% dano, rajadas mais rápidas e +1 hélice nos níveis 3 e 5.',
      en: '+24% damage, faster gusts & +1 blade at Lv.3 and Lv.5.',
    },
    maxLevel: 5,
    baseDamage: 40,
    baseCooldownMs: 1650,
    unlockedBy: 'caatinga',
    evolution: {
      requiredLaw: 'arrendamento_eolico',
      pairedPassive: 'chapeu_solar',
      name: { pt: 'Parque Eólico Comunitário', en: 'Community Wind Farm' },
      description: {
        pt: 'EVOLUÇÃO (Arrendamento Eólico): Dispara 4 hélices em vórtice solar que empurram e atordoam cercos inteiros!',
        en: 'EVOLUTION (Wind-Royalty Law): Unleashes 4 vortex blades that push back and stagger whole crowds!',
      },
    },
  },
  {
    id: 'drones_tuiuiu',
    icon: '🕊️',
    color: '#2dd4bf',
    name: { pt: 'Esquadrão Tuiuiú', en: 'Tuiuiú Wing Swarm' },
    description: {
      pt: 'Drones inspirados no tuiuiú mergulham em formação V perfurando grupos distantes.',
      en: 'Jabiru-inspired drones dive in V-formation, piercing distant squads.',
    },
    upgradeDesc: {
      pt: '+22% dano, formação mais larga e +1 drone perfurante.',
      en: '+22% damage, wider formation & +1 piercing drone.',
    },
    maxLevel: 5,
    baseDamage: 34,
    baseCooldownMs: 1450,
    unlockedBy: 'pantanal',
    evolution: {
      requiredLaw: 'corredores_ecologicos',
      pairedPassive: 'terere',
      name: { pt: 'Corredor da Biodiversidade', en: 'Biodiversity Corridor' },
      description: {
        pt: 'EVOLUÇÃO (Corredores Ecológicos): Revoada dupla de 6 drones que expõe alvos (+30% dano) e cura +2 HP!',
        en: 'EVOLUTION (Ecological Corridors): Twin flock of 6 drones that expose foes (+30% dmg) and heal +2 HP!',
      },
    },
  },
  {
    id: 'bonde_solar',
    icon: '🚊',
    color: '#10b981',
    name: { pt: 'Bonde VLT Solar', en: 'Solar VLT Tram' },
    description: {
      pt: 'Convoca um bonde elétrico silencioso que atravessa a tela derrubando bloqueios e hordas.',
      en: 'Summons a sleek solar tram charging straight across the crowd.',
    },
    upgradeDesc: {
      pt: '+28% dano, trilho mais largo e chegadas mais frequentes.',
      en: '+28% damage, wider lane & more frequent tram arrivals.',
    },
    maxLevel: 5,
    baseDamage: 66,
    baseCooldownMs: 3600,
    unlockedBy: 'atlantica',
    evolution: {
      requiredLaw: 'tarifa_zero_vlt',
      pairedPassive: 'bussola_cerrado',
      name: { pt: 'Malha Tarifa Zero', en: 'Zero-Fare Rail Grid' },
      description: {
        pt: 'EVOLUÇÃO (Tarifa Zero): Dois bondes cruzam em linhas paralelas deixando energia que acelera Gabriel!',
        en: 'EVOLUTION (Zero-Fare Transit): Twin trams surge in parallel lanes, energizing Gabriel!',
      },
    },
  },
  {
    id: 'arco_hidrossolar',
    icon: '⚡',
    color: '#38bdf8',
    name: { pt: 'Arco Hidrossolar', en: 'Hydro-Solar Arc' },
    description: {
      pt: 'Dispara relâmpagos limpos de Itaipu que saltam em cadeia entre inimigos e aliados.',
      en: 'Fires clean hydro-solar lightning arcing between enemies and allies.',
    },
    upgradeDesc: {
      pt: '+26% dano em cadeia, mais saltos elétricos e recarga menor.',
      en: '+26% chain damage, extra arcs & shorter cooldown.',
    },
    maxLevel: 5,
    baseDamage: 46,
    baseCooldownMs: 1380,
    unlockedBy: 'araucaria',
    evolution: {
      requiredLaw: 'rede_limpa_integrada',
      pairedPassive: 'chimarrao',
      name: { pt: 'Integração Continental 2030', en: 'Continental Grid 2030' },
      description: {
        pt: 'EVOLUÇÃO (Rede Limpa): Tempestade de 4 arcos hidrossolares simultâneos com explosão elétrica em cada impacto!',
        en: 'EVOLUTION (Clean Grid): Fires 4 simultaneous hydro-solar arcs with electric bursts on impact!',
      },
    },
  },
  // ── Phase 5: 5 New General Brazilian Solarpunk Weapons ─────────────────────
  {
    id: 'catavento_cerrado',
    icon: '🌻',
    color: '#fbbf24',
    name: { pt: 'Cata-Vento do Cerrado', en: 'Cerrado Pinwheel' },
    description: {
      pt: 'Lança sementes giratórias em espiral ao redor de Gabriel que cortam cercos em 360°.',
      en: 'Fires spiraling golden pinwheels around Gabriel, slicing 360° swarms.',
    },
    upgradeDesc: {
      pt: '+22% dano, +1 pétala por rajada e alcance maior.',
      en: '+22% damage, +1 petal per burst & longer reach.',
    },
    maxLevel: 5,
    baseDamage: 26,
    baseCooldownMs: 1280,
    evolution: {
      requiredLaw: 'agricultura_regenerativa',
      pairedPassive: 'chapeu_solar',
      name: { pt: 'Ventania dos Ipês', en: 'Ipê Whirlwind' },
      description: {
        pt: 'EVOLUÇÃO (Agro Regenerativo): Espiral contínua de 8 pétalas solares perfurantes!',
        en: 'EVOLUTION (Regenerative Farming): Continuous 8-petal piercing solar spiral!',
      },
    },
  },
  {
    id: 'rede_mangue',
    icon: '🕸️',
    color: '#14b8a6',
    name: { pt: 'Rede de Mangue', en: 'Mangrove Snare Net' },
    description: {
      pt: 'Arremessa redes ecológicas que desaceleram, prendem e drenam inimigos em grupo.',
      en: 'Casts living mangrove nets that slow, root, and damage clusters.',
    },
    upgradeDesc: {
      pt: '+25% dano, rede mais ampla e contenção mais longa.',
      en: '+25% damage, wider snare & longer root duration.',
    },
    maxLevel: 5,
    baseDamage: 32,
    baseCooldownMs: 2250,
    evolution: {
      requiredLaw: 'saneamento_universal',
      pairedPassive: 'rede_balanco',
      name: { pt: 'Muralha das Águas', en: 'Living Tide Wall' },
      description: {
        pt: 'EVOLUÇÃO (Saneamento): Lança 2 redes gigantes que prendem por 2,2 s e geram poças purificadoras!',
        en: 'EVOLUTION (Clean Water): Casts 2 giant nets rooting for 2.2 s and cleansing the ground!',
      },
    },
  },
  {
    id: 'pulso_agrofloresta',
    icon: '🌳',
    color: '#22c55e',
    name: { pt: 'Pulso Agroflorestal', en: 'Agroforestry Pulse' },
    description: {
      pt: 'Erguem-se clareiras vivas no chão que causam dano contínuo e fortalecem aliados.',
      en: 'Blooms living groves underfoot that damage foes continuously.',
    },
    upgradeDesc: {
      pt: '+26% dano por pulso, área maior e duração estendida.',
      en: '+26% pulse damage, larger grove & longer bloom.',
    },
    maxLevel: 5,
    baseDamage: 38,
    baseCooldownMs: 2700,
    evolution: {
      requiredLaw: 'bioeconomia_nativa',
      pairedPassive: 'terere',
      name: { pt: 'Santuário Vivo', en: 'Living Sanctuary' },
      description: {
        pt: 'EVOLUÇÃO (Bioeconomia): Clareira dupla gigante que cura +5 HP e enraíza invasores!',
        en: 'EVOLUTION (Bioeconomy): Twin giant groves that heal +5 HP and root invaders!',
      },
    },
  },
  {
    id: 'escudo_prisma',
    icon: '💎',
    color: '#a78bfa',
    name: { pt: 'Prisma Cívico', en: 'Civic Prism' },
    description: {
      pt: 'Dispara raios refratados que ricocheteiam entre inimigos próximos.',
      en: 'Fires refracted light beams that ricochet between nearby enemies.',
    },
    upgradeDesc: {
      pt: '+24% dano, mais ricochetes e feixe mais rápido.',
      en: '+24% damage, extra ricochets & quicker recharge.',
    },
    maxLevel: 5,
    baseDamage: 30,
    baseCooldownMs: 1120,
    evolution: {
      requiredLaw: 'dados_abertos_ia',
      pairedPassive: 'fita_bonfim',
      name: { pt: 'Farol da República', en: 'Beacon of the Republic' },
      description: {
        pt: 'EVOLUÇÃO (Dados Abertos): Feixes triplos em cadeia que expõem todo alvo atingido!',
        en: 'EVOLUTION (Open Data): Triple chaining prism beams that expose every hit target!',
      },
    },
  },
  {
    id: 'coro_popular',
    icon: '🥁',
    color: '#fb7185',
    name: { pt: 'Tambor do Mutirão', en: 'Mutirão Drumbeat' },
    description: {
      pt: 'Batida rítmica brasileira que detona ondas sonoras ao redor de Gabriel e seus aliados.',
      en: 'Brazilian rhythmic drumbeat pulsing shockwaves from Gabriel and allies.',
    },
    upgradeDesc: {
      pt: '+28% dano sonoro, raio ampliado e batida mais acelerada.',
      en: '+28% sonic damage, wider beat & faster cadence.',
    },
    maxLevel: 5,
    baseDamage: 42,
    baseCooldownMs: 2150,
    evolution: {
      requiredLaw: 'cultura_viva',
      pairedPassive: 'fita_bonfim',
      name: { pt: 'Cortejo Solarpunk', en: 'Solarpunk Parade' },
      description: {
        pt: 'EVOLUÇÃO (Cultura Viva): O tambor ecoa duas vezes seguidas e empurra chefes com força dobrada!',
        en: 'EVOLUTION (Living Culture): Double-echo drumbeat that blasts crowds with double knockback!',
      },
    },
  },
];

export const WEAPONS_BY_ID: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
) as Record<WeaponId, WeaponDef>;
