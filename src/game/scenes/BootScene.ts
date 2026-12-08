import Phaser from 'phaser';
import { generateProceduralTextures, TEXTURE_KEYS } from '../assetManifest';

/** [texture key, file name in /assets/sprites, square frame size] */
const SPRITE_SHEETS: [string, string, number][] = [
  [TEXTURE_KEYS.player, 'gabriel_sheet', 256],
  [TEXTURE_KEYS.enemyLobbyist, 'lobbyist_sheet', 256],
  [TEXTURE_KEYS.enemyMercenary, 'mercenary_sheet', 256],
  [TEXTURE_KEYS.enemyBot, 'disinfo_bot_sheet', 256],
  [TEXTURE_KEYS.enemyInfluencer, 'influencer_sheet', 256],
  [TEXTURE_KEYS.enemyEnforcer, 'enforcer_sheet', 256],
  [TEXTURE_KEYS.enemyBoss, 'boss_baron_sheet', 320],
  [TEXTURE_KEYS.allyBodyguard, 'ally_bodyguard_sheet', 256],
  [TEXTURE_KEYS.allyVolunteer, 'ally_volunteer_sheet', 256],
  [TEXTURE_KEYS.allyDrone, 'ally_drone_sheet', 256],
  [TEXTURE_KEYS.allyJournalist, 'ally_journalist_sheet', 256],
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Multi-Frame Animated Hero, Villain & Ally Sprite Sheets (v4.0)
    for (const [key, file, size] of SPRITE_SHEETS) {
      this.load.spritesheet(key, `/assets/sprites/${file}.png`, { frameWidth: size, frameHeight: size });
    }

    // Painted Brazilian City Ground Tiles & Praça Solar Medallion (v4.0)
    this.load.image(TEXTURE_KEYS.cityBlockDark, '/assets/tiles/tile_city_grey.jpg');
    this.load.image(TEXTURE_KEYS.cityBlockSolar, '/assets/tiles/tile_city_solar.jpg');
    this.load.image(TEXTURE_KEYS.plazaMedallion, '/assets/tiles/plaza_solar_medallion.png');

    // 3 Architectural Building Pairs (Grey -> Solarpunk)
    this.load.image(TEXTURE_KEYS.buildingGreyA, '/assets/sprites/building_grey.png');
    this.load.image(TEXTURE_KEYS.buildingSolarA, '/assets/sprites/building_solar.png');
    this.load.image(TEXTURE_KEYS.buildingGreyB, '/assets/sprites/building_grey_b.png');
    this.load.image(TEXTURE_KEYS.buildingSolarB, '/assets/sprites/building_solar_b.png');
    this.load.image(TEXTURE_KEYS.buildingGreyC, '/assets/sprites/building_grey_c.png');
    this.load.image(TEXTURE_KEYS.buildingSolarC, '/assets/sprites/building_solar_c.png');

    // Trees & Destructible Props
    this.load.image(TEXTURE_KEYS.treeIpeYellow, '/assets/sprites/tree_ipe_yellow.png');
    this.load.image(TEXTURE_KEYS.treeIpePink, '/assets/sprites/tree_ipe_pink.png');
    this.load.image(TEXTURE_KEYS.propBarricade, '/assets/sprites/prop_barricade.png');

    // Boss payoff chest (Baú do Mandato)
    this.load.image(TEXTURE_KEYS.chestMandato, '/assets/icons/chest_mandato.png');
  }

  create() {
    generateProceduralTextures(this);
    this.registerAnimations();
    this.scene.start('ArenaScene');
  }

  private registerAnimations() {
    const def = (key: string, texture: string, frames: number[], frameRate: number, repeat = -1) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: frames.map((frame) => ({ key: texture, frame })),
        frameRate,
        repeat,
      });
    };

    // Gabriel Hero Multi-Pose Animations (v4.1: smooth 2-step stride, zero idle stutter, no hand-swap)
    def('gabriel_idle', TEXTURE_KEYS.player, [0], 2);
    def('gabriel_run_side', TEXTURE_KEYS.player, [1, 2], 7.5);
    def('gabriel_run_up', TEXTURE_KEYS.player, [4], 4);
    def('gabriel_cast', TEXTURE_KEYS.player, [3], 6, 0);
    def('gabriel_dash', TEXTURE_KEYS.player, [6], 6, 0);
    def('gabriel_victory', TEXTURE_KEYS.player, [7], 4);

    // Enemy & Boss Animations (Mercenary & Boss walk on [0]; attack frame [1] triggers ONLY on real shots/charges!)
    def('enemy_lobbyist_run', TEXTURE_KEYS.enemyLobbyist, [0, 1], 7);
    def('enemy_mercenary_run', TEXTURE_KEYS.enemyMercenary, [0], 4);
    def('enemy_bot_hover', TEXTURE_KEYS.enemyBot, [0, 1], 6);
    def('enemy_boss_walk', TEXTURE_KEYS.enemyBoss, [0], 4);
    // Phase-pack enemies: frame [1] is the action pose (influencer pulse, enforcer shield block)
    def('enemy_influencer_run', TEXTURE_KEYS.enemyInfluencer, [0], 4);
    def('enemy_enforcer_run', TEXTURE_KEYS.enemyEnforcer, [0], 4);

    // Support Ally Animations
    def('ally_bodyguard_act', TEXTURE_KEYS.allyBodyguard, [0, 1], 4.5);
    def('ally_volunteer_act', TEXTURE_KEYS.allyVolunteer, [0, 1], 5);
    def('ally_drone_act', TEXTURE_KEYS.allyDrone, [0, 1], 6);
    def('ally_journalist_act', TEXTURE_KEYS.allyJournalist, [0, 1], 5);
  }
}
