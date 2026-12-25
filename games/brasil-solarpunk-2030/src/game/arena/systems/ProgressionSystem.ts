import { allySheetAnimKey } from '../mapArt';
import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import { gameBus } from '../../eventBus';
import type { ChoiceModalPayload, WeaponChoiceOption, PassiveChoiceOption } from '../../types';
import { WEAPONS, WEAPONS_BY_ID, type WeaponId } from '../../../data/weapons';
import { BEAM_ONLY_WEAPONS } from '../../../data/dailyChallenge';
import { MAX_WEAPON_SLOTS, PASSIVES, PASSIVES_BY_ID, PASSIVE_PER_LEVEL, type PassiveId } from '../../../data/passives';
import { LAWS, LAWS_BY_ID, isLawAvailableForRun, type LawId } from '../../../data/laws';
import type { AllyDef } from '../../../data/allies';
import { rand } from '../../../services/seed';
import { GABRIEL_BARKS_LAW, GABRIEL_BARKS_MUTIRAO } from '../../../data/barks';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import { MUTIRAO_COST, MUTIRAO_COOLDOWN_MS, CHEST_LEVELS, SCORE_LAW } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Level-up cards, laws, shop, Mandate Chests and weapon evolutions. */
export class ProgressionSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  getHealCost(): number {
    // Uncapped escalating heal cost so late game stays thrilling
    return 15 + this.s.healPurchases * 8;
  }

  getAllyCost(): number {
    return Math.round(24 * Math.pow(1.45, this.s.allies.length));
  }

  getLawCost(): number {
    return Math.max(1, Math.round(30 * Math.pow(1.38, this.s.passedLaws.length) * this.s.lawCostMult));
  }

  getRerollCost(kind?: 'weapon' | 'law'): number {
    if ((kind ?? this.s.activeChoiceKind) === 'weapon' && this.s.freeRerollsLeft > 0) return 0;
    return 20 + this.s.rerollCount * 10;
  }

  isHealDisabled(): boolean {
    return this.s.hasDailyTwist('no_heal');
  }

  isHealUseful(): boolean {
    if (this.isHealDisabled()) return false;
    return this.s.hp < this.s.maxHp * 0.95;
  }

  canEvolve(evo: { requiredLaw: LawId; pairedPassive: PassiveId }) {
    return this.s.passedLaws.includes(evo.requiredLaw) || (this.s.passiveLevels[evo.pairedPassive] ?? 0) > 0;
  }

  /** Owned max-level unevolved weapons that will evolve immediately upon taking this passive. */
  weaponsCompletedByPassive(passiveId: PassiveId): WeaponId[] {
    return WEAPONS.filter(
      (w) =>
        w.evolution &&
        !this.s.evolvedWeapons.has(w.id) &&
        (this.s.weaponLevels[w.id] ?? 0) >= w.maxLevel &&
        w.evolution.pairedPassive === passiveId &&
        !this.canEvolve(w.evolution),
    ).map((w) => w.id);
  }

  /** Owned max-level unevolved weapons that will evolve immediately upon passing this law. */
  weaponsCompletedByLaw(lawId: LawId): WeaponId[] {
    return WEAPONS.filter(
      (w) =>
        w.evolution &&
        !this.s.evolvedWeapons.has(w.id) &&
        (this.s.weaponLevels[w.id] ?? 0) >= w.maxLevel &&
        w.evolution.requiredLaw === lawId &&
        !this.canEvolve(w.evolution),
    ).map((w) => w.id);
  }

  /**
   * Baú do Mandato: the boss payoff. Spends `CHEST_LEVELS` level-ups on the highest-level
   * owned weapons (so builds focus instead of spreading), and if a weapon is maxed but missing
   * its paired item, hands over that item so it evolves on the spot.
   */
  openMandateChest(x: number, y: number) {
    this.s.chestsOpened++;
    const gained: string[] = [];
    // The first chest is a taste (+1); later chests pay out in full, so evolution #1 lands ~2:30–3:00.
    const levels = this.s.chestsOpened === 1 ? 1 : CHEST_LEVELS;
    for (let n = 0; n < levels; n++) {
      const upgradable = WEAPONS.filter((w) => {
        const lv = this.s.weaponLevels[w.id] ?? 0;
        return lv > 0 && lv < w.maxLevel;
      }).sort((a, b) => (this.s.weaponLevels[b.id] ?? 0) - (this.s.weaponLevels[a.id] ?? 0));
      // The n-th level goes to the n-th best weapon, so the top 2 grow together.
      const pick = upgradable[Math.min(n, upgradable.length - 1)];
      if (!pick) break;
      this.s.weaponLevels[pick.id] = (this.s.weaponLevels[pick.id] ?? 0) + 1;
      if (pick.id === 'dumont_blades') this.syncOrbitBlades();
      gained.push(pick.name[this.s.lang]);
    }

    // Evolution catalyst: a maxed weapon whose pairing is still missing gets its paired item.
    // From the 2nd chest on: the first one stays a taste, so evolution #1 is earned by play (~2:30).
    const passiveSlotsFree = this.s.chestsOpened >= 2 && this.ownedCount(this.s.passiveLevels) < this.s.maxPassiveSlots;
    let catalyst: string | null = null;
    for (const w of WEAPONS) {
      if (!w.evolution || this.s.evolvedWeapons.has(w.id)) continue;
      if ((this.s.weaponLevels[w.id] ?? 0) < w.maxLevel || this.canEvolve(w.evolution)) continue;
      if (!passiveSlotsFree) break;
      const pdef = PASSIVES_BY_ID[w.evolution.pairedPassive];
      this.applyPassiveChoice(pdef.id);
      catalyst = `${pdef.icon} ${pdef.name[this.s.lang]}`;
      break;
    }
    const evolvedBefore = this.s.evolvedWeapons.size;
    this.checkWeaponEvolutions();
    const evolvedNow = this.s.evolvedWeapons.size > evolvedBefore;

    track('chest_opened', { n: this.s.chestsOpened, levels: gained.length, evolved: evolvedNow });
    this.s.fx.triggerHitStop(60);
    this.s.fx.safeShake(220, 0.008);
    haptics.trigger('law');
    soundEngine.playLawPassed();
    this.s.fx.spawnRing(x, y, 240, 0xfacc15, 650);
    this.s.fx.spawnRing(x, y, 150, 0xfde047, 420);
    this.s.fx.spawnDebrisBurst(x, y, 0xfacc15, 14, 260);
    this.s.playerSys.triggerPose('victory', 900);
    if (!evolvedNow) {
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? `BAÚ DO MANDATO! +${gained.length} níveis` : `MANDATE CHEST! +${gained.length} levels`,
        '🎁',
      );
    }
    gained.forEach((name, k) => {
      this.s.time.delayedCall(k * 260, () => {
        this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 46 - k * 4, `⬆ ${name}`, '#fde047', 16);
      });
    });
    if (catalyst) {
      this.s.time.delayedCall(gained.length * 260, () => {
        this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 70, catalyst!, '#86efac', 16);
      });
    }
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  checkWeaponEvolutions() {
    for (const w of WEAPONS) {
      if (!w.evolution) continue;
      if (this.s.evolvedWeapons.has(w.id)) continue;
      const lv = this.s.weaponLevels[w.id] ?? 0;
      if (lv >= w.maxLevel && this.canEvolve(w.evolution)) {
        this.s.evolvedWeapons.add(w.id);
        if (w.id === 'dumont_blades') {
          this.syncOrbitBlades();
        }
        this.s.fx.showBanner(`★ ${w.evolution.name[this.s.lang]}!`, '⭐');
        soundEngine.playLawPassed();
        haptics.trigger('law');
        this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 200, 0xfacc15, 480);
        if (this.s.evolvedWeapons.size >= 3) this.s.checkMedal('evolve_3');
        if (this.s.evolvedWeapons.size >= 4) this.s.checkMedal('evolve_4');
      }
    }
  }

  tryBuyHeal() {
    if (!this.s.running || this.s.paused) return;
    if (this.isHealDisabled()) return;
    if (!this.isHealUseful()) return;
    const cost = this.getHealCost();
    if (this.s.gratitude < cost) return;

    this.s.gratitude -= cost;
    this.s.healPurchases++;
    const healAmt = Math.round(this.s.maxHp * 0.45);
    this.s.hp = Math.min(this.s.maxHp, this.s.hp + healAmt);
    this.s.shieldSec = Math.max(this.s.shieldSec, 2.5);
    soundEngine.playBuyHeal();
    haptics.trigger('gratitude');

    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 105, 0x34d399, 360);
    this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 34, `+${healAmt} HP`, '#4ade80', 18);
    this.s.hud.emitHud();
  }

  tryBuyAlly() {
    if (!this.s.running || this.s.paused) return;
    if (this.s.allies.length >= this.s.maxAllies) return;
    const cost = this.getAllyCost();
    if (this.s.gratitude < cost) return;

    this.s.gratitude -= cost;
    const pool = this.s.allyPool;
    this.spawnAlly(pool[this.s.allies.length % pool.length], this.s.player.x, this.s.player.y);
  }

  /** Adds an ally to the squad (hired, or freed from a Map 3 camp, or Tier-2 starting ally). */
  spawnAlly(def: AllyDef, x: number, y: number, silent = false) {
    if (this.s.allies.length >= this.s.maxAllies) return;
    const texMap: Record<AllyDef['id'], string> = {
      bodyguard: TEXTURE_KEYS.allyBodyguard,
      solar_volunteer: TEXTURE_KEYS.allyVolunteer,
      audit_drone: TEXTURE_KEYS.allyDrone,
      journalist: TEXTURE_KEYS.allyJournalist,
      boto: TEXTURE_KEYS.allyDrone,
      rede: TEXTURE_KEYS.allyVolunteer,
      brigadista: TEXTURE_KEYS.allyVolunteer,
      bike_courier: TEXTURE_KEYS.allyVolunteer,
      public_teacher: TEXTURE_KEYS.allyJournalist,
      solar_tech: TEXTURE_KEYS.allyDrone,
      eng_cisterna: TEXTURE_KEYS.allyVolunteer,
      biologa_campo: TEXTURE_KEYS.allyDrone,
      eng_cooperado: TEXTURE_KEYS.allyBodyguard,
      cientista_aberta: TEXTURE_KEYS.allyJournalist,
    };
    const animMap: Record<AllyDef['id'], string> = {
      bodyguard: 'ally_bodyguard_act',
      solar_volunteer: 'ally_volunteer_act',
      audit_drone: 'ally_drone_act',
      journalist: 'ally_journalist_act',
      boto: 'ally_drone_act',
      rede: 'ally_volunteer_act',
      brigadista: 'ally_volunteer_act',
      bike_courier: 'ally_volunteer_act',
      public_teacher: 'ally_journalist_act',
      solar_tech: 'ally_drone_act',
      eng_cisterna: 'ally_volunteer_act',
      biologa_campo: 'ally_drone_act',
      eng_cooperado: 'ally_bodyguard_act',
      cientista_aberta: 'ally_journalist_act',
    };
    // Map-reward allies wear their own sheet once it's loaded, else base ally sheet (or tinted player while deferred sheets stream).
    const ownSheet = def.sheet?.key ?? null;
    const useOwn = ownSheet !== null && this.s.anims.exists(allySheetAnimKey(ownSheet));
    const baseTex = texMap[def.id];
    const baseAnim = animMap[def.id];
    const hasBase = this.s.textures.exists(baseTex) && this.s.anims.exists(baseAnim);
    const tex = useOwn ? ownSheet! : hasBase ? baseTex : TEXTURE_KEYS.player;
    const anim = useOwn ? allySheetAnimKey(ownSheet!) : hasBase ? baseAnim : 'gabriel_idle';
    const baseScale = 0.25;
    const shadow = this.s.add
      .image(x, y + 16, TEXTURE_KEYS.shadowOval)
      .setScale(0.64)
      .setDepth(5);
    const sprite = this.s.add.sprite(x, y, tex, 0).setScale(baseScale).setOrigin(0.5, 0.78).setDepth(22);
    sprite.play(anim);
    if ((ownSheet && !useOwn) || !hasBase) sprite.setTint(def.color);
    const angle = (this.s.allies.length / Math.max(1, this.s.allies.length + 1)) * Math.PI * 2;
    this.s.allies.push({ def, sprite, shadow, baseScale, angle, fireTimer: 260 });
    if (this.s.allies.length >= this.s.maxAllies) this.s.checkMedal('max_allies');

    if (!silent) {
      soundEngine.playHireAlly();
      haptics.trigger('gratitude');
      this.s.fx.spawnRing(x, y, 92, def.color, 360);
      this.s.fx.spawnFloatingText(x, y - 36, `+ ${def.name[this.s.lang]}!`, '#fef08a', 16);
      this.s.hud.emitHud();
    }
  }

  /** Upgrades any allies spawned before deferred ally sheets finished loading. */
  upgradeAllySprites() {
    const texMap: Record<AllyDef['id'], string> = {
      bodyguard: TEXTURE_KEYS.allyBodyguard,
      solar_volunteer: TEXTURE_KEYS.allyVolunteer,
      audit_drone: TEXTURE_KEYS.allyDrone,
      journalist: TEXTURE_KEYS.allyJournalist,
      boto: TEXTURE_KEYS.allyDrone,
      rede: TEXTURE_KEYS.allyVolunteer,
      brigadista: TEXTURE_KEYS.allyVolunteer,
      bike_courier: TEXTURE_KEYS.allyVolunteer,
      public_teacher: TEXTURE_KEYS.allyJournalist,
      solar_tech: TEXTURE_KEYS.allyDrone,
      eng_cisterna: TEXTURE_KEYS.allyVolunteer,
      biologa_campo: TEXTURE_KEYS.allyDrone,
      eng_cooperado: TEXTURE_KEYS.allyBodyguard,
      cientista_aberta: TEXTURE_KEYS.allyJournalist,
    };
    const animMap: Record<AllyDef['id'], string> = {
      bodyguard: 'ally_bodyguard_act',
      solar_volunteer: 'ally_volunteer_act',
      audit_drone: 'ally_drone_act',
      journalist: 'ally_journalist_act',
      boto: 'ally_drone_act',
      rede: 'ally_volunteer_act',
      brigadista: 'ally_volunteer_act',
      bike_courier: 'ally_volunteer_act',
      public_teacher: 'ally_journalist_act',
      solar_tech: 'ally_drone_act',
      eng_cisterna: 'ally_volunteer_act',
      biologa_campo: 'ally_drone_act',
      eng_cooperado: 'ally_bodyguard_act',
      cientista_aberta: 'ally_journalist_act',
    };
    for (const a of this.s.allies) {
      const ownSheet = a.def.sheet?.key ?? null;
      if (ownSheet && this.s.anims.exists(allySheetAnimKey(ownSheet))) {
        if (a.sprite.texture.key !== ownSheet) {
          a.sprite.setTexture(ownSheet, 0).clearTint().play(allySheetAnimKey(ownSheet));
        }
        continue;
      }
      const baseTex = texMap[a.def.id];
      const baseAnim = animMap[a.def.id];
      if (this.s.textures.exists(baseTex) && this.s.anims.exists(baseAnim) && a.sprite.texture.key !== baseTex) {
        a.sprite.setTexture(baseTex, 0).play(baseAnim);
        if (!ownSheet) a.sprite.clearTint();
      }
    }
  }

  tryTriggerMutirao() {
    if (!this.s.running || this.s.paused) return;
    if (this.s.mutiraoCooldownLeftMs > 0 || this.s.gratitude < MUTIRAO_COST) return;

    this.s.gratitude -= MUTIRAO_COST;
    this.s.mutiraoCooldownLeftMs = MUTIRAO_COOLDOWN_MS;
    this.s.shieldSec = Math.max(this.s.shieldSec, 2.5);
    this.s.playerSys.triggerPose('majorCast', 420);
    soundEngine.playMutirao();
    haptics.trigger('law');
    this.s.fx.triggerHitStop(34);
    this.s.fx.safeShake(240, 0.009);

    // Clear ALL enemy bullets on screen!
    for (let i = this.s.projectiles.length - 1; i >= 0; i--) {
      if (this.s.projectiles[i].fromEnemy) {
        this.s.projectiles[i].sprite.destroy();
        this.s.projectiles.splice(i, 1);
      }
    }

    // Massive screen-clearing civic solar wave
    const blastDamage = (130 + this.s.level * 14) * this.s.damageMult;
    this.s.fx.triggerShockwave(this.s.player.x, this.s.player.y, 460, blastDamage, 380, 0xfacc15, false);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 480, 0x34d399, 540);
    this.s.fx.spawnDebrisBurst(this.s.player.x, this.s.player.y, 0xfde047, 16, 260);
    this.s.world.transformBuildingsNear(this.s.player.x, this.s.player.y, 520);

    const bark = Phaser.Utils.Array.GetRandom(GABRIEL_BARKS_MUTIRAO);
    this.s.fx.showVignette(bark[this.s.lang]);
    this.s.hud.emitHud();
  }

  /** Laws eligible on the current map (global + this map's + owned reward-weapon evolution laws). */
  getAvailableLaws() {
    return LAWS.filter((l) => isLawAvailableForRun(l, this.s.mapDef.id, this.s.weaponLevels));
  }

  hasUnpassedLaws(): boolean {
    return this.getAvailableLaws().some((l) => !this.s.passedLaws.includes(l.id));
  }

  tryOpenLawShop() {
    if (!this.s.running || this.s.paused || this.s.victoryPending || this.s.victoryHold) return;
    const remaining = this.getAvailableLaws().filter((l) => !this.s.passedLaws.includes(l.id));
    if (remaining.length === 0) return;
    const cost = this.getLawCost();
    if (this.s.gratitude < cost) return;

    this.s.activeChoiceKind = 'law';
    this.s.paused = true;
    haptics.trigger('tap');
    this.emitChoiceModal('law');
  }

  emitChoiceModal(kind: 'weapon' | 'law') {
    const rerollCost = this.getRerollCost(kind);
    if (kind === 'law') {
      const remaining = this.getAvailableLaws().filter((l) => !this.s.passedLaws.includes(l.id));
      const options = Phaser.Utils.Array.Shuffle([...remaining])
        .slice(0, 3)
        .map((l) => l.id)
        .sort((a, b) => this.weaponsCompletedByLaw(b).length - this.weaponsCompletedByLaw(a).length);
      const lawCompletesEvolutions: Partial<Record<LawId, WeaponId[]>> = {};
      for (const lId of options) {
        const evos = this.weaponsCompletedByLaw(lId);
        if (evos.length > 0) lawCompletesEvolutions[lId] = evos;
      }
      const payload: ChoiceModalPayload = {
        kind: 'law',
        lawOptions: options,
        lawCompletesEvolutions,
        rerollCost,
        isFreeReroll: false,
        canReroll: remaining.length > 3 && this.s.gratitude >= this.getLawCost() + rerollCost,
        gratitude: this.s.gratitude,
      };
      gameBus.emit('modal:choice', payload);
      return;
    }

    const candidates = this.getWeaponCandidates();
    const passiveCandidates = this.getPassiveCandidates();

    if (candidates.length + passiveCandidates.length === 0) {
      this.s.hp = Math.min(this.s.maxHp, this.s.hp + 25);
      const bonusGrat = this.s.addGratitude(12);
      this.s.resumeUnlessHeld();
      this.s.activeChoiceKind = null;
      this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 32, `+25 HP  +${bonusGrat} ✦`, '#fde047', 16);
      return;
    }

    const cardCount = this.s.levelUpCardCount;
    const isFreeReroll = rerollCost === 0;
    const picked = Phaser.Utils.Array.Shuffle([
      ...candidates.map((c) => ({ weapon: c })),
      ...passiveCandidates.map((c) => ({ passive: c })),
    ]).slice(0, cardCount);
    gameBus.emit('modal:choice', {
      kind: 'weapon',
      weaponOptions: picked.flatMap((p) => ('weapon' in p ? [p.weapon] : [])),
      passiveOptions: picked.flatMap((p) => ('passive' in p ? [p.passive] : [])),
      rerollCost,
      isFreeReroll,
      canReroll:
        candidates.length + passiveCandidates.length > cardCount && (isFreeReroll || this.s.gratitude >= rerollCost),
      gratitude: this.s.gratitude,
    });
  }

  tryRerollChoice() {
    if (!this.s.activeChoiceKind) return;
    if (this.s.activeChoiceKind === 'weapon' && this.s.freeRerollsLeft > 0) {
      this.s.freeRerollsLeft--;
      soundEngine.playUiClick();
      haptics.trigger('tap');
      this.emitChoiceModal('weapon');
      this.s.hud.emitHud();
      return;
    }
    const cost = this.getRerollCost(this.s.activeChoiceKind);
    const minRequired = this.s.activeChoiceKind === 'law' ? this.getLawCost() + cost : cost;
    if (this.s.gratitude < minRequired) return;

    this.s.gratitude -= cost;
    this.s.rerollCount++;
    soundEngine.playUiClick();
    haptics.trigger('tap');
    this.emitChoiceModal(this.s.activeChoiceKind);
    this.s.hud.emitHud();
  }

  applyLawChoice(lawId: LawId) {
    this.s.activeChoiceKind = null;
    if (this.s.passedLaws.includes(lawId)) {
      this.s.resumeUnlessHeld();
      return;
    }
    const cost = this.getLawCost();
    if (this.s.gratitude >= cost) this.s.gratitude -= cost;

    const law = LAWS_BY_ID[lawId];
    this.s.passedLaws.push(lawId);
    if (this.s.passedLaws.length >= 4) this.s.checkMedal('laws_4');
    if (this.s.passedLaws.length >= 8) this.s.checkMedal('laws_8');
    const eff = law.effects;

    if (eff.fixSpeedMult) this.s.fixSpeedMult *= eff.fixSpeedMult;
    if (eff.fixGratitudeMult) this.s.fixGratitudeMult *= eff.fixGratitudeMult;
    if (eff.districtBonusPct) this.s.districtBonusPct += eff.districtBonusPct;
    if (eff.districtBonusHeal) this.s.districtBonusHeal += eff.districtBonusHeal;
    if (eff.enemySlowPct) this.s.enemySlowPct = Math.min(0.45, this.s.enemySlowPct + eff.enemySlowPct);
    if (eff.fireRateMult) this.s.fireRateMult *= eff.fireRateMult;
    if (eff.moveSpeedMult) this.s.moveSpeedMult *= eff.moveSpeedMult;
    if (eff.dashShockwave) this.s.dashShockwave = true;
    if (eff.damageMult) this.s.damageMult *= eff.damageMult;
    if (eff.areaBonus) this.s.areaMult += eff.areaBonus;
    if (eff.xpMult) this.s.xpMult *= eff.xpMult;
    if (eff.hpRegenPerSec) this.s.hpRegenPerSec += eff.hpRegenPerSec;
    if (eff.maxHpBonus) {
      this.s.maxHp += eff.maxHpBonus;
      this.s.hp = Math.min(this.s.maxHp, this.s.hp + eff.maxHpBonus);
    }
    if (eff.extraProjectiles) this.s.extraProjectiles += eff.extraProjectiles;
    if (eff.gratitudeMult) this.s.gratitudeMult *= eff.gratitudeMult;
    if (eff.allyDamageMult) this.s.allyDamageMult *= eff.allyDamageMult;
    // Map 2 (Maré Alta) flood tide modifiers
    if (eff.floodDurationMult) {
      this.s.floodDurationMult *= eff.floodDurationMult;
      this.s.hazard.onFloodLawChanged();
    }
    if (eff.floodDrainRadiusBonus) this.s.floodDrainRadiusBonus += eff.floodDrainRadiusBonus;
    if (eff.instantDrainAround && this.s.hazard.active) {
      this.s.hazard.drainAround(this.s.player.x, this.s.player.y, false);
    }
    if (eff.floodPeriodMult) {
      this.s.floodPeriodMult *= eff.floodPeriodMult;
      this.s.hazard.onFloodLawChanged();
    }
    if (eff.floodSlowResist) this.s.floodSlowResist = Math.min(0.8, this.s.floodSlowResist + eff.floodSlowResist);
    // Map 3 (Serra do Fogo) wildfire & camp modifiers
    if (eff.fireSpreadMult) this.s.fireSpreadMult *= eff.fireSpreadMult;
    if (eff.fireExtinguishMult) this.s.fireExtinguishMult *= eff.fireExtinguishMult;
    if (eff.instantExtinguish && this.s.fire.active) {
      this.s.fire.extinguishAround(this.s.player.x, this.s.player.y, 320, false);
    }
    if (eff.campIgnitePeriodMult) this.s.campIgnitePeriodMult *= eff.campIgnitePeriodMult;
    if (eff.campDamageMult) this.s.campDamageMult *= eff.campDamageMult;
    if (eff.fireDrainMult) this.s.fireDrainMult *= eff.fireDrainMult;
    // Map 4 (Brasília) caucus vote modifiers
    if (eff.zoneCaptureMult) this.s.zoneCaptureMult *= eff.zoneCaptureMult;
    if (eff.zoneVoteGainMult) this.s.zoneVoteGainMult *= eff.zoneVoteGainMult;
    if (eff.zoneFlipSlowMult) this.s.zoneFlipSlowMult *= eff.zoneFlipSlowMult;
    if (eff.flipperGapMult) this.s.flipperGapMult *= eff.flipperGapMult;

    this.s.mandate.addSolarpunkProgress(eff.solarpunkInstant, this.s.player.x, this.s.player.y, 650, false);
    this.s.addScore(SCORE_LAW);
    this.s.shieldSec = Math.max(this.s.shieldSec, 2.2);
    this.s.playerSys.triggerPose('majorCast', 450);
    soundEngine.playLawPassed();
    haptics.trigger('law');

    this.s.fx.safeShake(180, 0.006);
    this.s.fx.showBanner(`${law.title[this.s.lang]}!`, '📜');
    const bark = GABRIEL_BARKS_LAW[this.s.passedLaws.length % GABRIEL_BARKS_LAW.length];
    this.s.fx.showVignette(bark[this.s.lang]);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 260, 0xfacc15, 540);
    this.s.fx.spawnDebrisBurst(this.s.player.x, this.s.player.y, 0xfde047, 12, 200);
    this.checkWeaponEvolutions();
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  openWeaponLevelUpModal() {
    soundEngine.playLevelUp();
    haptics.trigger('gratitude');

    if (this.s.autoUpgrade) {
      const candidates = this.getWeaponCandidates();
      const passiveCandidates = this.getPassiveCandidates();
      if (candidates.length + passiveCandidates.length === 0) {
        this.s.hp = Math.min(this.s.maxHp, this.s.hp + 25);
        const bonusGrat = this.s.addGratitude(12);
        this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 32, `+25 HP  +${bonusGrat} ✦`, '#fde047', 16);
        this.s.hud.emitHud();
        return;
      }

      const ownedCount = this.ownedCount(this.s.weaponLevels);
      // Focus: the two highest-level weapons get priority so evolutions actually happen.
      const focus = new Set(
        (Object.entries(this.s.weaponLevels) as [WeaponId, number][])
          .filter(([, lv]) => lv > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
          .map(([id]) => id),
      );
      // Items that complete a focused weapon's evolution pairing are worth grabbing early.
      const wantedPassives = new Set(
        WEAPONS.filter((w) => focus.has(w.id) && w.evolution && !this.canEvolve(w.evolution)).map(
          (w) => w.evolution!.pairedPassive,
        ),
      );
      // Passives: worth a little less than levelling a weapon, so early damage isn't diluted.
      const bestPassive = passiveCandidates
        .map((c) => ({
          opt: c,
          score: (c.isNew ? 46 : 30) - c.nextLevel * 4 + (wantedPassives.has(c.passiveId) ? 70 : 0) + rand() * 18,
        }))
        .sort((a, b) => b.score - a.score)[0];
      const scored = candidates
        .map((c) => {
          let score = 0;
          if (c.willEvolve) score += 1000;
          // Fill to 3 weapons fast; the 4th slot is a late luxury, not a dilution.
          if (c.isNew && ownedCount < 3) score += 320;
          else if (c.isNew) score += 40;
          if (focus.has(c.weaponId)) score += 45;
          score += 60 - c.nextLevel * 8;
          return { opt: c, score: score + rand() * 12 };
        })
        .sort((a, b) => b.score - a.score);

      if (bestPassive && (!scored.length || bestPassive.score > scored[0].score)) {
        const pdef = PASSIVES_BY_ID[bestPassive.opt.passiveId];
        const lv = bestPassive.opt.nextLevel;
        const label = {
          pt: bestPassive.opt.isNew ? `NOVO ITEM: ${pdef.name.pt}!` : `${pdef.name.pt} → Nv. ${lv}`,
          en: bestPassive.opt.isNew ? `NEW ITEM: ${pdef.name.en}!` : `${pdef.name.en} → Lv. ${lv}`,
        };
        this.s.autoUpgradeToast = { weaponId: null, passiveId: pdef.id, icon: pdef.icon, label };
        this.s.autoUpgradeToastMs = 2800;
        this.applyPassiveChoice(pdef.id);
        this.s.fx.spawnFloatingText(
          this.s.player.x,
          this.s.player.y - 42,
          `${pdef.icon} ${label[this.s.lang]}`,
          '#fde047',
          15,
        );
        return;
      }

      const best = scored[0].opt;
      const def = WEAPONS_BY_ID[best.weaponId];
      const name = best.willEvolve && def.evolution ? def.evolution.name : def.name;
      const namePt = name.pt;
      const nameEn = name.en;
      const labelPt = best.willEvolve
        ? `★ ${namePt} (EVOLUÍDA!)`
        : best.isNew
          ? `NOVA ARMA: ${namePt}!`
          : `${namePt} → Nv. ${best.nextLevel}`;
      const labelEn = best.willEvolve
        ? `★ ${nameEn} (EVOLVED!)`
        : best.isNew
          ? `NEW WEAPON: ${nameEn}!`
          : `${nameEn} → Lv. ${best.nextLevel}`;

      this.s.autoUpgradeToast = {
        weaponId: best.weaponId,
        label: { pt: labelPt, en: labelEn },
      };
      this.s.autoUpgradeToastMs = 2800;
      this.applyWeaponChoice(best.weaponId);
      this.s.fx.spawnFloatingText(
        this.s.player.x,
        this.s.player.y - 42,
        this.s.lang === 'pt' ? `⚡ ${labelPt}` : `⚡ ${labelEn}`,
        best.willEvolve ? '#fde047' : '#7dd3fc',
        15,
      );
      return;
    }

    this.s.activeChoiceKind = 'weapon';
    this.s.paused = true;
    this.emitChoiceModal('weapon');
  }

  getWeaponCandidates(): WeaponChoiceOption[] {
    const candidates: WeaponChoiceOption[] = [];
    const slotsFull = this.ownedCount(this.s.weaponLevels) >= MAX_WEAPON_SLOTS;
    const beamOnly = this.s.hasDailyTwist('beam_only');
    for (const w of WEAPONS) {
      if (w.unlockedBy && !this.s.clearedMaps.includes(w.unlockedBy)) continue;
      const cur = this.s.weaponLevels[w.id] ?? 0;
      if (cur === 0 && beamOnly && !BEAM_ONLY_WEAPONS.includes(w.id)) continue;
      if (cur === 0 && slotsFull) continue;
      if (cur < w.maxLevel) {
        const nextLevel = cur + 1;
        const willEvolve = Boolean(w.evolution && nextLevel === w.maxLevel && this.canEvolve(w.evolution));
        candidates.push({
          weaponId: w.id,
          nextLevel,
          isNew: cur === 0,
          willEvolve,
        });
      }
    }
    return candidates;
  }

  ownedCount(levels: Partial<Record<string, number>>) {
    return Object.values(levels).filter((lv) => (lv ?? 0) > 0).length;
  }

  getPassiveCandidates(): PassiveChoiceOption[] {
    const slotsFull = this.ownedCount(this.s.passiveLevels) >= this.s.maxPassiveSlots;
    return PASSIVES.flatMap((p) => {
      const cur = this.s.passiveLevels[p.id] ?? 0;
      if ((cur === 0 && slotsFull) || cur >= p.maxLevel) return [];
      const completesEvolutions = this.weaponsCompletedByPassive(p.id);
      return [
        {
          passiveId: p.id,
          nextLevel: cur + 1,
          isNew: cur === 0,
          ...(completesEvolutions.length > 0 ? { completesEvolutions } : {}),
        },
      ];
    });
  }

  applyPassiveChoice(passiveId: PassiveId) {
    this.s.activeChoiceKind = null;
    const def = PASSIVES_BY_ID[passiveId];
    const cur = this.s.passiveLevels[passiveId] ?? 0;
    if (cur >= def.maxLevel) {
      this.s.resumeUnlessHeld();
      return;
    }
    this.s.passiveLevels[passiveId] = cur + 1;
    this.checkWeaponEvolutions(); // a new passive can complete a Lv 5 weapon's pairing
    const step = PASSIVE_PER_LEVEL[passiveId];
    switch (passiveId) {
      case 'cafezinho':
        this.s.fireRateMult /= 1 - step;
        break;
      case 'bandeira':
        this.s.areaMult += step;
        break;
      case 'ima_feira':
        this.s.magnetMult += step;
        break;
      case 'espirito_mutirao':
        this.s.gratitudeMult += step;
        break;
      case 'havaianas':
        this.s.moveSpeedMult += step;
        break;
      case 'colete':
        this.s.armor += step;
        break;
      case 'chapeu_solar':
        this.s.damageMult *= 1 + step;
        break;
      case 'terere':
        this.s.xpMult *= 1 + step;
        break;
      case 'bussola_cerrado':
        this.s.fixSpeedMult *= 1 + step;
        break;
      case 'fita_bonfim':
        this.s.allyDamageMult *= 1 + step;
        break;
      case 'rede_balanco':
        this.s.hpRegenPerSec += step;
        this.s.maxHp += 8;
        this.s.hp = Math.min(this.s.maxHp, this.s.hp + 8);
        break;
      case 'chimarrao':
        this.s.dashCooldownMaxMs = Math.max(800, Math.round(this.s.dashCooldownMaxMs * (1 - step)));
        this.s.areaMult += 0.05;
        break;
    }
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 120, 0xfacc15, 360);
    haptics.trigger('tap');
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  applyWeaponChoice(weaponId: WeaponId) {
    this.s.activeChoiceKind = null;
    const cur = this.s.weaponLevels[weaponId] ?? 0;
    const def = WEAPONS_BY_ID[weaponId];
    this.s.weaponLevels[weaponId] = Math.min(def.maxLevel, cur + 1);
    if (weaponId === 'dumont_blades') this.syncOrbitBlades();
    this.checkWeaponEvolutions();
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 120, 0x38bdf8, 360);
    haptics.trigger('tap');
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  syncOrbitBlades() {
    const lv = this.s.weaponLevels.dumont_blades ?? 0;
    const evolved = this.s.evolvedWeapons.has('dumont_blades');
    // Clamped so a bad stat value can never spin this loop forever (iOS freeze guard).
    const desired = Math.min(16, lv > 0 ? lv + 1 + this.s.extraProjectiles + (evolved ? 2 : 0) : 0);
    const key = evolved ? TEXTURE_KEYS.droneBladeGold : TEXTURE_KEYS.droneBlade;
    while (this.s.orbitBladeSprites.length < desired) {
      const blade = this.s.add.image(this.s.player.x, this.s.player.y, key).setScale(0.9).setDepth(24);
      this.s.orbitBladeSprites.push(blade);
    }
    // Runs every frame: only swap textures when the key actually changed (on evolution).
    this.s.orbitBladeSprites.forEach((s) => {
      if (s.texture.key !== key) s.setTexture(key);
    });
  }
}
