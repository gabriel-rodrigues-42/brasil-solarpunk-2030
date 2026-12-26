import {formation,volley,phaseLines,sidestep} from './encounters'
import { zones, inside, warnings, type Zone } from './hazards';
import { createChapterProps, type ArenaProp } from './props';
import { ALEX_BARKS, BOSS_TAUNTS, pickBark, type Bark, type BarkSpeaker } from './barks';
import { cases } from './cases';
import R from '@dimforge/rapier3d-compat';
import { load, store } from './save';
import { sound, quiet, voice, vibrate, bossVoice } from './audio';
import { getSkin, isSkinUnlocked, type SockSkinId } from './skins';
import { getDailyChallenge, type DailyChallenge } from './daily';
import { SURFERS_UPGRADES } from './surfers/maps';
import { SurfersRun } from './surfers/surfersEngine';
import type { SurfersMapId } from './surfers/types';
export type Point = { x: number; z: number };
export type Role = 0 | 1 | 2;
export type Panel =
  | 'title'
  | 'play'
  | 'resume'
  | 'pause'
  | 'cases'
  | 'wardrobe'
  | 'intro'
  | 'clue'
  | 'deduce'
  | 'repair'
  | 'lost'
  | 'verdict'
  | 'credits'
  | 'help'
  | 'album'
  | 'arcade'
  | 'score'
  | 'rushWin'
  | 'surfers'
  | 'surfersPause'
  | 'surfersOver';

export function formatRushTime(secs: number): string {
  const safe = Math.max(0, secs);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function rushMedal(secs: number): { label: string; stars: number } {
  if (secs <= 115) return { label: 'Ouro', stars: 3 };
  if (secs <= 155) return { label: 'Prata', stars: 2 };
  return { label: 'Bronze', stars: 1 };
}

export function arcadeMedal(score: number): string {
  if (score >= 30) return 'Ouro';
  if (score >= 20) return 'Prata';
  if (score >= 10) return 'Bronze';
  return '';
}
export const PERK_COST = 10;
export const PERK_INFO = [
  { name: 'Chicote Longo', desc: 'Cool: alcance extra e +1 na parede' },
  { name: 'Reflexo Largo', desc: 'Wise: janela maior e 3 reflexões' },
  { name: 'Torre Turbo', desc: 'Engenheiro: tiro rápido e marca -40%' },
] as const;

export function parseLaunchQuery(
  search: string,
):
  | { kind: 'case'; chapter: number }
  | { kind: 'rush' | 'daily' | 'arcade' }
  | { kind: 'surfers'; mapId: SurfersMapId }
  | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const mode = params.get('mode')?.toLowerCase();
  if (mode === 'rush') return { kind: 'rush' };
  if (mode === 'daily') return { kind: 'daily' };
  if (mode === 'arcade') return { kind: 'arcade' };
  if (mode === 'surfers') {
    const rawMap = Number(params.get('map'));
    const mapId = (Number.isInteger(rawMap) && rawMap >= 1 && rawMap <= 3 ? rawMap - 1 : 0) as SurfersMapId;
    return { kind: 'surfers', mapId };
  }
  const rawCase = Number(params.get('case'));
  if (Number.isInteger(rawCase) && rawCase >= 1 && rawCase <= 6) return { kind: 'case', chapter: rawCase };
  return null;
}

export const roles = ['Cool', 'Wise', 'Engenheiro'];
export const powers = ['Lacrada Federal', 'Cadê a Fonte?', 'Gambiarra Suprema'];
export const colors = ['#ff815e', '#64dcf5', '#ffcf4d'];
export const hubs = [
  { x: 0, z: -4.7, name: 'Máquina de aventuras', panel: 'cases' },
  { x: -6, z: 0, name: 'Guarda-roupa', panel: 'wardrobe' },
  { x: 6, z: -1, name: 'Mural de pistas', panel: 'album' },
  { x: 5, z: 4, name: 'Fliperama', panel: 'arcade' },
  { x: -4, z: 4, name: 'Manual', panel: 'help' },
] as const;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const vec = (x: number, z: number) => ({ x, y: 0, z });
const limit = (v: number, n: number) => Math.max(-n, Math.min(v, n));
const toward = (a: Point, b: Point, speed: number) => {
  const k = speed / Math.max(0.001, distance(a, b));
  return vec((b.x - a.x) * k, (b.z - a.z) * k);
};
type Enemy = Point & {
  body: R.RigidBody;
  kind: 'paper' | 'stamp' | 'bot' | 'boss';
  hp: number;
  max: number;
  shield: number;
  cool: number;
  hurt: number;
  stun: number;
  marked: number;
  knockTimer: number;
  rushWindup: number;
  rushDash: number;
  angle: number;
  turn: number;
  sidestep: number;
};
type ShotSource = 'wise' | 'reflect' | 'turret' | 'enemy';
type DamageSource = 'cool' | 'wise' | 'reflect' | 'turret' | 'ult';
type Shot = Point & { dx: number; dz: number; ally: boolean; life: number; dmg: number; charge: number; source: ShotSource };
type Marker = Point & { role: Role; label: string };
export type Popup = { id: number; x: number; z: number; text: string; color: string; age: number; life: number };
export class Game {
  save = load();
  saved = true;
  panel: Panel = 'title';
  back: Panel = 'play';
  chapter = 0;
  world!: R.World;
  player!: R.RigidBody;
  pos = { x: 0, z: 0 };
  role: Role = this.save.persona;
  hp = 6;
  time = 0;
  yaw = 0.52;
  speed = 0;
  inv = 0;
  attack = 0;
  missed=0;
  dash = 0;
  lunge = 0;
  lungeAngle = 0;
  moveDir = { x: 0, z: 0 };
  pendingSwing = false;
  cool = 0;
  cooldown = 0;
  combo = 0;
  comboTimer = 0;
  empoweredWhip = 0;
  attackBuffer = 0;
  jumpBuffer = 0;
  charge = 0;
  barrier = 0;
  reflect = 0;
  reflectCool = 0;
  reflectCharges = 0;
  turret = 0;
  overdrive = 0;
  device = { x: 0, z: 0 };
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  fx: (Point & { life: number; color: string })[] = [];
  coins: Point[] = [];
  hearts: Point[] = [];
  props: ArenaProp[] = [];
  popups: Popup[] = [];
  private popupSeq = 1;
  hitStop = 0;
  swapBonus = 0;
  bark: Bark | null = null;
  private barkCool = 0;
  private bossMidTaunted = false;
  markers: Marker[] = [];
  found: boolean[] = [];
  clue = 0;
  stage = 0;
  wrong = -1;
  bolts = 0;
  earned = 0;
  stars = 0;
  arcade = false;
  bossRush = false;
  dailyMode = false;
  dailySpec: DailyChallenge | null = null;
  rushQueue: number[] = [];
  rushIndex = 0;
  rushTime = 0;
  rushNewRecord = false;
  private swapCount = 0;
  remaining = 0;
  danger: Zone[] = [];
  delay = 0;
  turn = 0;
  message = '';
  ttl = 0;
  surfers: SurfersRun | null = null;
  machineTab: 'cases' | 'surfers' = 'cases';
  constructor() {
    this.enter(0);
    this.panel = 'title';
  }
  get atkUpgrade() {
    return this.bossRush ? 1 : this.save.upgrades[0];
  }
  get hpUpgrade() {
    return this.bossRush ? 1 : this.save.upgrades[1];
  }
  get dashUpgrade() {
    return this.bossRush ? 1 : this.save.upgrades[2];
  }
  get max() {
    if (this.dailyMode && this.dailySpec?.modId === 'glass') return 4;
    return 6 + this.hpUpgrade;
  }
  hasPerk(i: 0 | 1 | 2) {
    return !this.bossRush && this.save.perks[i];
  }
  get boss() {
    return this.enemies.find((e) => e.kind === 'boss');
  }
  get near() {
    return hubs.find((h) => distance(h, this.pos) < 1.9);
  }
  get target() {
    return this.markers.find((m, i) => !this.found[i] && distance(m, this.pos) < 1.85);
  }
  get playing() {
    return this.panel === 'play';
  }
  get next() {
    const i = this.save.stars.indexOf(0);
    return i === -1 ? 6 : i + 1;
  }
  persist() {
    this.saved = store(this.save);
  }
  sfx(k: Parameters<typeof sound>[0]) {
    if (!this.save.muted) sound(k);
  }
  equipSkin(skinId: SockSkinId) {
    if (!isSkinUnlocked(skinId, this.save.stars)) return false;
    this.save.skin = skinId;
    this.persist();
    this.sfx('switch');
    this.say(getSkin(skinId).quip);
    return true;
  }
  buyPerk(i: 0 | 1 | 2) {
    if (this.save.perks[i] || this.save.yarn < PERK_COST) return false;
    this.save.yarn -= PERK_COST;
    this.save.perks[i] = true;
    this.persist();
    this.sfx('win');
    this.say(PERK_INFO[i].name + ' ativado!');
    return true;
  }
  buySurfersUpgrade(i: 0 | 1 | 2) {
    const level = this.save.surfersUpgrades[i];
    const cost = level * 4 + 4;
    if (level >= 2 || this.save.yarn < cost) return false;
    this.save.yarn -= cost;
    this.save.surfersUpgrades[i] = level + 1;
    this.persist();
    this.sfx('win');
    this.say(SURFERS_UPGRADES[i].name + ' melhorado!');
    return true;
  }
  say(msg: string) {
    this.message = msg;
    this.ttl = 2.3;
  }
  popup(p: Point, text: string, color = '#fff7d6', life = 0.85) {
    this.popups.push({ id: this.popupSeq++, x: p.x, z: p.z, text, color, age: 0, life });
    if (this.popups.length > 14) this.popups.shift();
  }
  speak(speaker: BarkSpeaker, text: string, force = false) {
    if (!force && this.barkCool > 0) return;
    const name = speaker === 'alex' ? 'Alex ' + roles[this.role] : (cases[this.chapter - 1]?.boss ?? 'Chefe');
    this.bark = { speaker, name, text, ttl: 2.7 };
    this.barkCool = force ? 1.8 : 4.2;
    if (speaker === 'boss' && !this.save.muted) bossVoice(this.chapter, force ? 6 : 4);
  }
  toggleMusic() {
    this.save.musicOff = !this.save.musicOff;
    this.persist();
  }
  cycleQuality() {
    const order: Array<'auto' | 'high' | 'low'> = ['auto', 'high', 'low'];
    const next = order[(order.indexOf(this.save.quality) + 1) % order.length];
    this.save.quality = next;
    this.persist();
  }
  open(p: Panel) {
    quiet();
    this.back = this.panel;
    this.panel = p;
    if (!this.save.muted && p === 'intro') voice(this.chapter, p);
  }
  speakVerdict() {
    if (!this.save.muted && this.panel === 'verdict' && this.chapter > 0) {
      voice(this.chapter, 'verdict');
    }
  }
  close() {
    if (this.panel === 'surfers') {
      if (this.surfers) this.surfers.paused = true;
      this.open('surfersPause');
      return;
    }
    if (this.panel === 'surfersPause') {
      if (this.surfers) this.surfers.paused = false;
      this.panel = 'surfers';
      return;
    }
    if (this.panel === 'surfersOver') {
      this.enter(0);
      return;
    }
    if (this.panel === 'play') {
      this.open('pause');
      return;
    }
    if (this.panel === 'title') return;
    if (this.panel === 'clue') {
      this.follow();
      return;
    }
    if (
      this.panel === 'lost' ||
      this.panel === 'score' ||
      this.panel === 'rushWin' ||
      this.panel === 'credits' ||
      this.panel === 'verdict'
    ) {
      this.enter(0);
      return;
    }
    this.open(['help', 'wardrobe', 'cases', 'album', 'arcade'].includes(this.panel) ? this.back : 'play');
  }
  body(p: Point, r: number) {
    const b = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(p.x, 0, p.z).enabledTranslations(true, false, true).lockRotations(),
    );
    this.world.createCollider(R.ColliderDesc.ball(r).setRestitution(0.45).setFriction(0), b);
    return b;
  }
  get checkpoint(){return this.save.checkpoints[this.chapter-1]}
  private record(clues:number, boss=false){
    this.save.checkpoints[this.chapter-1]={clues,boss,wrong:this.wrong,charge:this.charge,yarn:this.earned}
    this.persist()
  }
  restart(){
    this.save.checkpoints[this.chapter-1]=null
    this.enter(this.chapter)
  }
  toggleAssist(){
    this.save.assist=!this.save.assist
    this.persist()
  }
  enter(ch: number, arcade = false) {
    quiet();
    this.surfers = null;
    this.world?.free();
    this.world = new R.World(vec(0, 0));
    for (const [x, z, w, d] of [
      [-9, 0, 0.5, 8],
      [9, 0, 0.5, 8],
      [0, -7, 10, 0.5],
      [0, 7, 10, 0.5],
    ])
      this.world.createCollider(R.ColliderDesc.cuboid(w, 2, d).setTranslation(x, 0, z));
    this.chapter = ch;
    this.arcade = arcade;
    this.bossRush = false;
    this.dailyMode = false;
    this.dailySpec = null;
    this.rushQueue = [];
    this.rushIndex = 0;
    this.rushTime = 0;
    this.rushNewRecord = false;
    this.remaining = 30;
    this.pos = { x: 0, z: ch ? 4 : 1 };
    this.player = this.body(this.pos, 0.46);
    this.enemies = [];
    this.shots = [];
    this.markers = [];
    this.fx = [];
    this.found = [];
    this.coins = [];
    this.hearts = [];
    this.props = [];
    this.popups = [];
    this.hitStop = 0;
    this.swapBonus = 0;
    this.bark = null;
    this.barkCool = 0;
    this.bossMidTaunted = false;
    this.hp = this.max;
    this.time =
      this.speed =
      this.attack =
      this.cool =
      this.dash =
      this.lunge =
      this.combo =
      this.comboTimer =
      this.empoweredWhip =
      this.attackBuffer =
      this.jumpBuffer =
      this.charge =
      this.cooldown =
      this.ttl =
      this.barrier =
      this.reflect =
      this.reflectCool =
      this.reflectCharges =
      this.turret =
      this.overdrive =
        0;
    this.pendingSwing = false;
    this.danger = [];
    this.turn = 0;
    this.stage = this.bolts = this.earned = this.stars = 0;
    this.inv = 0.8;
    this.yaw = 0.55;
    this.wrong = -1;
    this.panel = 'play';
    if (arcade) this.scatter(6);
    if (ch) {
      this.save.chapter = ch;
      this.persist();
      const cp=this.checkpoint
      if(!cp){
        this.nextRoom()
        this.open('intro')
      }else{
        this.charge=cp.charge;this.earned=cp.yarn;this.wrong=cp.wrong;this.stage=cp.clues
        if(cp.clues===3&&!cp.boss){
          this.found=[true]
          this.open('deduce')
        }else{
          this.nextRoom()
          this.open('resume')
        }
      }
    }
  }
  enterBossRush() {
    this.enter(0, false);
    this.bossRush = true;
    this.dailyMode = false;
    this.dailySpec = null;
    this.rushQueue = [1, 2, 3, 4, 5, 6];
    this.rushIndex = 1;
    this.rushTime = 0;
    this.rushNewRecord = false;
    this.chapter = this.rushQueue[0];
    this.stage = 3;
    this.hp = this.max;
    this.nextRoom();
    this.panel = 'play';
  }
  enterDailyChallenge(date: Date = new Date()) {
    const spec = getDailyChallenge(date);
    this.enter(0, false);
    this.bossRush = true;
    this.dailyMode = true;
    this.dailySpec = spec;
    this.rushQueue = [...spec.bosses];
    this.rushIndex = 1;
    this.rushTime = 0;
    this.rushNewRecord = false;
    this.chapter = this.rushQueue[0];
    this.stage = 3;
    this.hp = this.max;
    this.nextRoom();
    this.say(`Diário #${spec.code}: ${spec.modTitle}!`);
    this.panel = 'play';
  }
  enterSurfers(mapId: SurfersMapId = 0) {
    quiet();
    this.chapter = 0;
    this.arcade = false;
    this.bossRush = false;
    this.dailyMode = false;
    this.machineTab = 'surfers';
    const prevBest = this.save.surfersBest[mapId] ?? 0;
    this.surfers = new SurfersRun(mapId, this.save.surfersUpgrades, prevBest, {
      sfx: (k) => this.sfx(k),
      vibrate: (p) => vibrate(p),
      onFinish: (summary) => {
        this.save.yarn = Math.min(99999, this.save.yarn + summary.yarn);
        if (summary.score > this.save.surfersBest[mapId]) {
          this.save.surfersBest[mapId] = summary.score;
        }
        if (summary.distance > this.save.surfersDist[mapId]) {
          this.save.surfersDist[mapId] = summary.distance;
        }
        this.persist();
        this.open('surfersOver');
      },
    });
    this.panel = 'surfers';
  }
  applyLaunchQuery(search: string) {
    const req = parseLaunchQuery(search);
    if (!req) return false;
    if (req.kind === 'surfers') {
      this.enterSurfers(req.mapId);
      return true;
    }
    if (req.kind === 'rush') {
      this.enterBossRush();
      return true;
    }
    if (req.kind === 'daily') {
      this.enterDailyChallenge();
      return true;
    }
    if (req.kind === 'arcade') {
      this.enter(0, true);
      return true;
    }
    if (req.kind === 'case') {
      this.enter(req.chapter);
      return true;
    }
    return false;
  }
  scatter(n: number) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.chapter + this.stage;
      let cx = Math.cos(a) * 7;
      let cz = Math.sin(a) * 5;
      for (const pr of this.props) {
        if (Math.hypot(cx - pr.x, cz - pr.z) < pr.radius + 0.7) {
          cx = limit(cx + (cx >= pr.x ? 1.2 : -1.2), 7.4);
          cz = limit(cz + (cz >= pr.z ? 1.0 : -1.0), 5.2);
        }
      }
      this.coins.push({ x: cx, z: cz });
    }
  }
  spawn(x: number, z: number, kind: Enemy['kind'], shield = 0) {
    const hp = kind === 'boss' ? 26 + this.chapter * 4 : kind === 'stamp' ? 5 : kind === 'paper' ? 4 : 3;
    this.enemies.push({
      x,
      z,
      body: this.body({ x, z }, kind === 'boss' ? 1 : 0.48),
      kind,
      hp,
      max: hp,
      shield,
      cool: kind === 'boss' ? 0.9 : 1.55 + this.enemies.length * 0.36,
      hurt: 0,
      stun: 0,
      marked: 0,
      knockTimer: 0,
      rushWindup: 0,
      rushDash: 0,
      angle: 0,
      turn: 0,
      sidestep: 0,
    });
  }
  nextRoom() {
    for (const e of this.enemies) this.world.removeRigidBody(e.body);
    this.enemies = [];
    this.shots = [];
    this.coins = [];
    this.hearts = [];
    this.props = [];
    this.popups = [];
    this.hitStop = 0;
    this.swapBonus = 0;
    this.bark = null;
    this.bossMidTaunted = false;
    this.markers = [];
    this.turret = 0;
    this.overdrive = 0;
    this.found = [];
    this.ttl = 0;
    this.danger = [];
    this.delay = 2.2;
    this.turn=0
    this.attack=this.dash=this.lunge=this.cool=this.cooldown=this.combo=this.comboTimer=this.empoweredWhip=this.attackBuffer=this.jumpBuffer=this.barrier=this.reflect=this.reflectCool=this.reflectCharges=0
    this.pendingSwing = false;
    this.missed=0;this.fx=[]
    this.stage++;
    if (this.stage === 4) this.delay = 1.1;
    this.hp = Math.min(this.max, this.hp + (this.bossRush ? 1 : 2));
    this.inv = 0.8;
    this.pos = { x: 0, z: 4 };
    this.player.setTranslation(vec(0, 4), true);
    this.player.setLinvel(vec(0, 0), true);
    this.props = createChapterProps(this.chapter, this.stage, this.bossRush);
    this.scatter(3);
    const sign = this.chapter % 2 ? -1 : 1;
    if (this.stage <= 3) {
      const offset = this.stage - 1;
      const stations: Marker[] = [
        { x: sign * 5, z: -3, role: 1, label: 'Examinar' },
        { x: -sign * 5, z: -2, role: 2, label: 'Consertar' },
        { x: sign * 5, z: 2, role: 1, label: 'Investigar' },
      ];
      this.markers = [stations[offset]];
      this.found = [false];
      const guards = formation(this.chapter, this.stage);
      let shielded = false;
      for (const guard of guards) {
        const giveShield = this.stage >= 2 && !shielded && (guard.kind === 'bot' || guard.kind === 'stamp');
        if (giveShield) shielded = true;
        this.spawn(guard.x, guard.z, guard.kind, giveShield ? 2 : 0);
      }
    } else {
      this.spawn(0, -3, 'boss');
      this.say('Escudo rompido! Derrote o chefe.');
      const taunt = BOSS_TAUNTS[this.chapter];
      if (taunt) this.speak('boss', taunt.start, true);
    }
  }
  equip(role: Role) {
    const changed = role !== this.role;
    this.role = this.save.persona = role;
    this.persist();
    this.sfx('switch');
    if (changed && this.playing && this.enemies.length > 0) {
      this.swapBonus = 2.5;
      this.swapCount++;
      if (this.swapCount % 3 === 0) {
        this.speak('alex', pickBark(ALEX_BARKS.bicker));
      }
    }
    if (this.playing)
      this.say(roles[role] + [' · Golpe elástico', ' · Disparo e reflexão', ' · Torre automática'][role]);
  }
  buy(i: number) {
    const cost = 4 + this.save.upgrades[i] * 4;
    if (this.save.yarn < cost || this.save.upgrades[i] >= 2) return;
    this.save.yarn -= cost;
    this.save.upgrades[i]++;
    this.hp = this.max;
    this.persist();
    this.sfx('pick');
  }
  collect() {
    if(this.found[0]||!this.chapter||this.stage>3)return
    this.record(this.stage)
    this.found[0] = true;
    this.clue = this.stage - 1;
    this.sfx('pick');
    this.open('clue');
  }
  follow() {
    if (this.stage < 3) {
      this.nextRoom();
      this.open('play');
    } else this.open('deduce');
  }
  answer(i: number, correct: number) {
    if (i !== correct) {
      this.wrong = i;
      this.record(3);
      this.sfx('ouch');
      if (!this.save.muted) bossVoice(this.chapter, 6);
      return;
    }
    this.sfx('busted');
    this.record(3, true);
    this.nextRoom();
    this.open('play');
  }
  use() {
    if (!this.playing || this.arcade || this.boss) return;
    if (!this.chapter) {
      this.open(this.near?.panel ?? 'cases');
      return;
    }
    if (this.stage === 3 && this.found[0]) {
      this.open('deduce');
      return;
    }
    const m = this.target;
    if (!m) {
      this.say('Aproxime-se do sinal luminoso');
      return;
    }
    if (this.enemies.length) {
      this.say('Derrote os guardas da pista');
      return;
    }
    if (m.role !== this.role) {
      this.equip(m.role);
      this.say(roles[m.role]+' a postos! '+m.label+' agora.');
      return;
    }
    if (m.role === 2) this.open('repair');
    else this.collect();
  }
  burst(p: Point, color: string) {
    this.fx.push({ x: p.x, z: p.z, life: 0.36, color });
  }
  damage(e: Enemy, n: number, gain = 10, source: DamageSource = 'cool') {
    if (e.hp <= 0) return;
    let dmg = n;
    let extraGain = 0;

    // Persona swap synergy bonus ("Troca Esperta!")
    if (this.swapBonus > 0 && source !== 'turret') {
      this.swapBonus = 0;
      dmg += 1;
      extraGain += 10;
      this.hitStop = Math.max(this.hitStop, 0.038);
      this.sfx('combo');
      this.popup(e, 'TROCA ESPERTA!', '#ffe45e', 0.95);
      this.speak('alex', pickBark(ALEX_BARKS.swapCombo));
    }

    // Engineer turret marks target for Cool bonus synergy
    if (source === 'turret') {
      e.marked = 3.2;
    } else if (source === 'cool' && e.marked > 0) {
      e.marked = 0;
      dmg += 2;
      extraGain += 10;
      this.hitStop = Math.max(this.hitStop, 0.042);
      this.sfx('combo');
      this.popup(e, 'ALVO MARCADO!', '#ffcf4d', 0.95);
    }

    // Fake-News Shield interaction: Wise reflect, Engineer turret, or Ult shatter it instantly + stagger!
    if (e.shield > 0) {
      if (source === 'reflect' || source === 'turret' || source === 'ult') {
        e.shield = 0;
        e.stun = Math.max(e.stun, e.kind === 'boss' ? 0.65 : 0.95);
        e.rushWindup = 0;
        e.rushDash = 0;
        extraGain += 14;
        this.hitStop = Math.max(this.hitStop, 0.055);
        this.sfx('shatter');
        vibrate(22);
        this.burst(e, '#64dcf5');
        this.popup(e, 'FONTE CHECADA!', '#6ef7ff', 1.05);
        this.speak('alex', pickBark(ALEX_BARKS.shieldBreak));
        dmg = Math.max(1, Math.ceil(dmg * 0.65));
      } else {
        e.shield--;
        if (e.shield <= 0) {
          e.stun = Math.max(e.stun, 0.85);
          this.sfx('shatter');
          this.popup(e, 'ESCUDO QUEBROU!', '#ff85d8', 0.9);
        } else {
          this.popup(e, 'FAKE NEWS!', '#ff85d8', 0.7);
        }
        dmg = 1;
      }
    }

    const prevHp = e.hp;
    e.hp -= dmg;
    this.popup(e, '-' + dmg, source === 'reflect' ? '#6ef7ff' : colors[this.role], 0.68);
    if (e.kind === 'boss' && !this.bossMidTaunted && e.hp > e.max / 2 && e.hp <= e.max * 0.78) {
      this.bossMidTaunted = true;
      const taunt = BOSS_TAUNTS[this.chapter];
      if (taunt) this.speak('boss', taunt.mid);
    }
    if (e.kind === 'boss' && e.hp > 0 && e.hp <= e.max / 2 && prevHp > e.max / 2) {
      this.say(phaseLines[this.chapter]);
      this.burst(e, '#ffd44e');
      this.sfx('phase');
      vibrate([20, 35, 25]);
      this.hitStop = Math.max(this.hitStop, 0.07);
      e.shield = 2;
      e.cool = 0.75;
      this.popup(e, 'FASE 2!', '#ffdf4d', 1.15);
      const taunt = BOSS_TAUNTS[this.chapter];
      if (taunt) this.speak('boss', taunt.phase2, true);
      if (distance(e, this.pos) < 4.2) {
        this.player.setLinvel(toward(e, this.pos, 14), true);
      }
    }
    e.hurt = 0.2;
    if (gain + extraGain > 0) {
      const chargeMul = this.dailyMode && this.dailySpec?.modId === 'glass' ? 1.5 : 1;
      this.charge = Math.min(100, Math.round(this.charge + (gain + extraGain) * chargeMul));
    }
    this.burst(e, colors[this.role]);
    this.sfx('hit');
    vibrate(source === 'reflect' ? 20 : 10);
    const isWhip = source === 'cool' && this.combo === 3;
    const knock = e.kind === 'boss' ? (isWhip ? 6.8 : 2) : (isWhip ? 17.5 : 9);
    const v = toward(this.pos, e, knock);
    e.body.setLinvel(v, true);
    if (isWhip) e.knockTimer = 0.34;
    if (e.hp <= 0) {
      this.world.removeRigidBody(e.body);
      this.enemies = this.enemies.filter((f) => f !== e);
      if (!this.enemies.length && e.kind !== 'boss')
        this.say('Caminho livre! ' + this.markers[0].label + ' com ' + roles[this.markers[0].role]);
      if (e.kind === 'boss') {
        if (this.bossRush) {
          this.sfx('win');
          vibrate([25, 45, 40]);
          const total = this.rushQueue.length || 6;
          if (this.rushIndex < total) {
            this.rushIndex++;
            this.chapter = this.rushQueue[this.rushIndex - 1] ?? this.rushIndex;
            this.stage = 3;
            this.nextRoom();
            this.say(`Chefe ${this.rushIndex}/${total}: ${cases[this.chapter - 1].boss}!`);
          } else {
            const tenths = Math.max(1, Math.round(this.rushTime * 10));
            if (this.dailyMode && this.dailySpec) {
              const sameDay = this.save.dailyDate === this.dailySpec.dateKey;
              if (!sameDay || this.save.dailyBest === 0 || tenths < this.save.dailyBest) {
                this.save.dailyDate = this.dailySpec.dateKey;
                this.save.dailyBest = tenths;
                this.rushNewRecord = true;
                this.persist();
              }
            } else if (this.save.rushBest === 0 || tenths < this.save.rushBest) {
              this.save.rushBest = tenths;
              this.rushNewRecord = true;
              this.persist();
            }
            this.danger = [];
            this.open('rushWin');
          }
          return;
        }
        this.stars = 1 + Number(this.earned >= 9) + Number(this.wrong === -1);
        this.save.stars[this.chapter - 1] = Math.max(this.stars, this.save.stars[this.chapter - 1]);
        this.danger = [];
        this.save.checkpoints[this.chapter - 1] = null;
        this.save.chapter = 0;
        this.save.yarn = Math.min(99999, this.save.yarn + this.earned + 2);
        this.persist();
        this.sfx('win');
        vibrate([25, 45, 40]);
        this.open('verdict');
      }
    }
  }
  hit(amount = 1, fromHazard = false) {
    if ((!fromHazard && (this.inv > 0 || this.barrier > 0)) || this.dash > 0.46 || !this.playing) return;
    const dmg = this.save.assist ? 1 : amount;
    this.hp -= dmg;
    this.sfx('ouch');
    vibrate(32);
    this.inv = this.save.assist ? 2 : 0.95;
    this.burst(this.pos, '#ff5533');
    this.popup(this.pos, '-' + dmg + ' ♥', '#ff5b5b', 0.8);
    if (this.hp <= 0) this.open('lost');
  }
  shoot(p: Point, a: number, s: number, ally = false, dmg = 2, charge = 7, source: ShotSource = ally ? 'wise' : 'enemy') {
    this.shots.push({ x: p.x, z: p.z, dx: Math.sin(a) * s, dz: Math.cos(a) * s, life: 2.9, ally, dmg, charge, source });
  }
  auto(p: Point) {
    const e = this.enemies.slice().sort((a, b) => distance(a, p) - distance(b, p))[0];
    return e ? Math.atan2(e.x - p.x, e.z - p.z) : this.yaw;
  }
  private hitProp(prop: ArenaProp, dmg: number) {
    if (!prop.breakable || prop.hp <= 0) return false;
    prop.hp -= dmg;
    prop.hurt = 0.2;
    this.burst(prop, '#ffcf4d');
    if (prop.hp <= 0) {
      this.props = this.props.filter((p) => p !== prop);
      this.sfx('shatter');
      vibrate(18);
      this.hitStop = Math.max(this.hitStop, 0.04);
      this.popup(prop, 'QUEBROU!', '#ffe45e', 0.9);
      this.speak('alex', pickBark(ALEX_BARKS.propBreak));
      if (prop.drop === 'heart') this.hearts.push({ x: prop.x, z: prop.z });
      else this.coins.push({ x: prop.x, z: prop.z });
    } else {
      this.sfx('hit');
    }
    return true;
  }
  private chipCover(prop: ArenaProp, dmg = 1) {
    if (prop.hp <= 0) return;
    prop.hp -= dmg;
    prop.hurt = 0.16;
    this.burst(prop, '#ffe9a8');
    if (prop.hp <= 0) {
      this.props = this.props.filter((p) => p !== prop);
      this.sfx('shatter');
      vibrate(14);
      this.popup(prop, prop.breakable ? 'QUEBROU!' : 'COBERTURA CAIU!', '#ffe45e', 0.9);
      if (prop.breakable) {
        if (prop.drop === 'heart') this.hearts.push({ x: prop.x, z: prop.z });
        else this.coins.push({ x: prop.x, z: prop.z });
      }
    }
  }
  private swingCool() {
    const empowered = this.empoweredWhip > 0;
    if (empowered) {
      this.empoweredWhip = 0;
      this.combo = 3;
    } else {
      this.combo = this.comboTimer > 0 && this.combo < 3 ? this.combo + 1 : 1;
    }
    this.comboTimer = 1.15;
    const dailyWhip = this.dailyMode && this.dailySpec?.modId === 'whip';
    const isWhip = this.combo === 3 || (dailyWhip && this.combo === 2);
    this.cool = isWhip ? 0.46 : 0.36;

    const range = (isWhip ? 3.65 : 3.25) + (this.hasPerk(0) ? 0.45 : 0);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const baseDmg = (isWhip ? 4 : 3) + this.atkUpgrade + (empowered ? 1 : 0);
    const gain = isWhip ? 18 : 13;

    let hitAny = false;
    for (const e of [...this.enemies]) {
      const d = distance(e, this.pos);
      if (d < range) {
        // Directional forward elastic arc (always hits very close targets < 1.7u)
        const dot = d < 1.7 ? 1 : ((e.x - this.pos.x) * fx + (e.z - this.pos.z) * fz) / Math.max(0.001, d);
        if (dot >= -0.25) {
          if (isWhip) {
            this.hitStop = Math.max(this.hitStop, 0.045);
            this.popup(e, empowered ? 'CHICOTE TURBO!' : 'CHICOTE!', '#ff9b54', 0.85);
          }
          this.damage(e, baseDmg, gain, 'cool');
          hitAny = true;
        }
      }
    }
    for (const pr of [...this.props]) {
      if (pr.breakable && distance(pr, this.pos) < pr.radius + (isWhip ? 2.75 : 2.45)) {
        if (this.hitProp(pr, 2)) hitAny = true;
      }
    }
    if (hitAny) {
      this.missed = 0;
    } else if (this.enemies.length) {
      if (++this.missed === 3) {
        this.say('Chegue perto ou troque para Wise e atire.');
        this.missed = 0;
      }
    }
    return hitAny;
  }
  fire() {
    if (!this.playing) return;
    if (this.cool > 0) {
      this.attackBuffer = 0.13;
      return;
    }
    this.attackBuffer = 0;
    const a = this.auto(this.pos);
    if (this.dash <= 0) this.yaw = a;
    this.attack = 1;
    this.sfx('dash');
    this.cool = [0.4, 0.68, 1.85][this.role];
    if (this.role === 0) {
      this.burst(this.pos, colors[0]);
      const nearest = this.enemies.slice().sort((u, v) => distance(u, this.pos) - distance(v, this.pos))[0];
      const nd = nearest ? distance(nearest, this.pos) : Infinity;
      const toX = nearest ? (nearest.x - this.pos.x) / Math.max(0.001, nd) : 0;
      const toZ = nearest ? (nearest.z - this.pos.z) / Math.max(0.001, nd) : 0;
      const movingAway = this.speed > 0.1 && this.moveDir.x * toX + this.moveDir.z * toZ < -0.25;
      if (this.dash <= 0 && this.speed > 0.1 && !movingAway && nearest && nd > 1.9 && nd < 5.4) {
        this.lunge = 0.15;
        this.lungeAngle = a;
        if (nd < 3.25) {
          this.pendingSwing = false;
          this.swingCool();
        } else {
          this.pendingSwing = true;
        }
      } else {
        this.pendingSwing = false;
        this.swingCool();
      }
    } else if (this.role === 1) {
      if (this.reflectCool <= 0) {
        const longReflect = this.hasPerk(1) || (this.dailyMode && this.dailySpec?.modId === 'reflect');
        this.reflect = Math.max(this.reflect, longReflect ? 0.36 : 0.22);
        this.reflectCharges = longReflect ? 3 : 2;
        this.reflectCool = longReflect ? 1.25 : 1.5;
      }
      this.shoot(this.pos, a, 13, true, 2, 6);
    } else {
      const hadTurret = this.turret > 0;
      this.device = { ...this.pos };
      this.turret = Math.max(this.turret, 4.5);
      this.bolts = hadTurret ? Math.max(this.bolts, 0.35) : 0.25;
    }
  }
  ultimate() {
    if (!this.playing || !this.chapter) return;
    if(!this.enemies.length){this.say('Guarde o poder para a próxima luta!');return}
    if (this.charge < 100) {
      this.say('Acertar inimigos carrega o poder');
      return;
    }
    this.charge = 0;
    this.say(powers[this.role] + '!');
    this.sfx('win');
    if (this.role === 0) {
      for (const e of [...this.enemies]) this.damage(e, 8 + this.atkUpgrade * 2, 0, 'ult');
      for (const pr of [...this.props]) if (pr.breakable) this.hitProp(pr, 2);
    }
    if (this.role === 1) {
      this.barrier = 2.2;
      this.hp = Math.min(this.max, this.hp + 1);
      this.popup(this.pos, '+1 ♥', '#7afcff', 0.9);
    }
    if (this.role === 2) {
      this.device = { ...this.pos };
      this.bolts = 0.18;
      this.turret = 6.5;
      this.overdrive = 6.5;
      for (const e of [...this.enemies]) if (distance(e, this.pos) < 3.6) this.damage(e, 4, 0, 'ult');
    }
  }
  jump() {
    if (!this.playing) return;
    if (this.cooldown > 0) {
      this.jumpBuffer = 0.13;
      return;
    }
    this.jumpBuffer = 0;
    // Dash-cancel out of swing recovery / lunge immediately!
    this.lunge = 0;
    this.pendingSwing = false;
    this.cool = Math.min(this.cool, 0.08);
    this.dash = 1;
    this.cooldown = 0.95 - this.dashUpgrade * 0.16;
    this.sfx('dash');
  }
  updateEnemy(e: Enemy, dt: number) {
    e.hurt -= dt;
    if (e.marked > 0) e.marked = Math.max(0, e.marked - dt);
    if (e.knockTimer > 0) e.knockTimer = Math.max(0, e.knockTimer - dt);
    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - dt);
      e.body.setLinvel(vec(0, 0), true);
      return;
    }
    if (e.hurt > 0 && e.kind !== 'boss') return;
    const boss = e.kind === 'boss',
      shoot = e.kind === 'bot' || boss;
    const d = distance(e, this.pos);

    // Boss 2nd attack: telegraphed directional rush!
    if (boss && e.rushWindup > 0) {
      e.rushWindup = Math.max(0, e.rushWindup - dt);
      e.body.setLinvel(vec(0, 0), true);
      if (e.rushWindup <= 0) {
        e.rushDash = 0.42;
        this.sfx('dash');
      }
      return;
    }
    if (boss && e.rushDash > 0) {
      e.rushDash = Math.max(0, e.rushDash - dt);
      const spd = 12.2 * (this.save.assist ? 0.72 : 1) * (e.marked > 0 ? 0.75 : 1);
      e.body.setLinvel(vec(Math.sin(e.angle) * spd, Math.cos(e.angle) * spd), true);
      for (const pr of [...this.props]) {
        if (distance(e, pr) < pr.radius + 1.05) this.chipCover(pr, 3);
      }
      if (d < 1.85 && this.inv <= 0) {
        this.hit(2, true);
        this.player.setLinvel(toward(e, this.pos, 11), true);
      }
      if (e.rushDash <= 0) {
        e.cool = 1.1;
      }
      return;
    }

    e.cool -= dt;
    if (e.cool > 0.55) e.angle = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
    const markSlow = e.marked > 0 ? (this.hasPerk(2) ? 0.6 : 0.72) : 1;
    const speed = (boss ? 1.5 : e.kind === 'stamp' ? 1.9 : 2.25) * (this.save.assist ? 0.72 : 1) * markSlow;
    const moveTo=e.sidestep>0?sidestep(this.chapter,e.turn,e):null
    e.sidestep-=dt
    const v = moveTo && distance(e,moveTo)>.4 ? toward(e,moveTo,3.5*speed) : toward(e, this.pos, (shoot && d < 4 ? -0.5 : 1) * speed);
    if (e.cool > 0) e.body.setLinvel(e.cool < 0.55 ? vec(0, 0) : v, true);
    else if (shoot) {
      const pattern = boss ? this.chapter : 0;
      const enraged = boss && e.hp <= e.max / 2;
      const rushCadence = enraged ? 2 : 3;
      if (boss && e.turn > 0 && e.turn % rushCadence === 0) {
        e.turn++;
        e.angle = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
        e.rushWindup = 0.62;
        this.popup(e, 'INVESTIDA!', '#ff5668', 0.85);
        return;
      }
      for(const shot of volley(pattern,e.turn,enraged,e.angle))this.shoot(e,shot.angle,shot.speed)
      e.turn++;
      e.cool=boss ? Math.max(1.25, (enraged?1.55:1.9)-this.chapter*.06):2.2;
      if(boss)e.sidestep=.64
    } else {
      const k = (e.kind === 'stamp' ? 12 : 8) * (this.save.assist ? 0.72 : 1) * markSlow;
      e.body.setLinvel(vec(Math.sin(e.angle) * k, Math.cos(e.angle) * k), true);
      if (e.cool < -0.25) e.cool = 1.6;
    }
    if (d < (boss ? 1.72 : 1.2) && e.cool < 0.24) this.hit();
    if (boss && d < 1.65) {
      this.hit();
      this.player.setLinvel(toward(e, this.pos, 9), true);
    }
  }
  tick(dt: number, x: number, z: number) {
    if (this.panel === 'surfers' && this.surfers) {
      this.surfers.tick(dt);
      return;
    }
    if (!this.playing) return;
    this.barkCool = Math.max(0, this.barkCool - dt);
    if (this.bark && (this.bark.ttl -= dt) <= 0) this.bark = null;
    this.popups = this.popups.filter((pop) => (pop.age += dt) < pop.life);
    for (const pr of this.props) if (pr.hurt > 0) pr.hurt = Math.max(0, pr.hurt - dt);
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      this.fx = this.fx.filter((f) => (f.life -= dt) > 0);
      return;
    }
    // Slow the threats, never the player or the arcade clock.
    const turboMul = this.dailyMode && this.dailySpec?.modId === 'turbo' ? 1.18 : 1;
    const threatDt = (this.save.assist ? dt * 0.72 : dt) * turboMul;
    this.time += dt;
    if (this.bossRush) this.rushTime += dt;
    if (this.chapter && this.enemies.length && (this.delay -= threatDt) <= 0) {
      if (this.danger.length) {
        const insideDanger = this.danger.some((zone) => inside(this.pos, zone));
        if (insideDanger && this.dash === 0) this.hit(2, true);
        else if (insideDanger && this.dash > 0) {
          this.popup(this.pos, 'ESQUIVA!', '#87f7c4', 0.85);
          const metaChance = this.turn % 3 === 0;
          this.speak('alex', pickBark(metaChance ? ALEX_BARKS.meta : ALEX_BARKS.dodge));
        }
        if (this.turret > 0 && this.danger.some((zone) => inside(this.device, zone))) {
          this.turret = 0;
          this.overdrive = 0;
          this.burst(this.device, '#ffcf4d');
          this.say('A torre foi atingida!');
        }
        this.danger = [];
        this.delay = this.stage === 4 ? 1.55 : 2.45;
      } else {
        this.danger = zones(this.chapter, this.pos, this.turn++);
        this.delay = 1.35;
        this.sfx('hazard');
        this.say(warnings[this.chapter] + '! Saia do vermelho.');
        this.ttl = this.delay;
      }
    }
    if (!this.enemies.length) this.danger = [];
    if (!this.playing) return;
    this.cool -= dt;
    this.inv -= dt;
    this.ttl -= dt;
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.combo = 0;
    this.empoweredWhip = Math.max(0, this.empoweredWhip - dt);
    this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.barrier = Math.max(0, this.barrier - dt);
    this.reflect = Math.max(0, this.reflect - dt);
    this.reflectCool = Math.max(0, this.reflectCool - dt);
    this.swapBonus = Math.max(0, this.swapBonus - dt);
    this.cooldown -= dt;
    // Consume buffered jump / attack inputs as soon as cooldowns finish!
    if (this.jumpBuffer > 0 && this.cooldown <= 0) this.jump();
    if (this.attackBuffer > 0 && this.cool <= 0) this.fire();
    this.turret = Math.max(0, this.turret - dt);
    this.overdrive = Math.max(0, this.overdrive - dt);
    this.bolts -= dt;
    this.attack = Math.max(0, this.attack - dt * 3.5);
    this.dash = Math.max(0, this.dash - dt * 3.9);
    const wasLunging = this.lunge > 0;
    this.lunge = Math.max(0, this.lunge - dt);
    const len = Math.hypot(x, z);
    this.speed = Math.min(1, len);
    this.moveDir = len > 0.05 ? { x: x / len, z: z / len } : { x: 0, z: 0 };
    if (len > 0.1 && this.dash <= 0 && this.lunge <= 0 && this.attack < 0.65) this.yaw = Math.atan2(x, z);
    if(this.dash>.92 && len>.1)this.yaw=Math.atan2(x,z)
    const moveVx = (x * 5.7) / Math.max(1, len);
    const moveVz = (z * 5.7) / Math.max(1, len);
    this.player.setLinvel(
      this.dash > 0
        ? vec(15 * Math.sin(this.yaw), 15 * Math.cos(this.yaw))
        : this.lunge > 0
          ? vec(moveVx * 0.45 + 10.5 * Math.sin(this.lungeAngle), moveVz * 0.45 + 10.5 * Math.cos(this.lungeAngle))
          : vec(moveVx, moveVz),
      true,
    );
    for (const e of this.enemies) this.updateEnemy(e, threatDt);
    this.world.timestep = dt;
    this.world.step();
    const p = this.player.translation();
    let px = limit(p.x, 8);
    let pz = limit(p.z, 6);
    if (this.dash <= 0) {
      for (const pr of this.props) {
        const dx = px - pr.x;
        const dz = pz - pr.z;
        const d = Math.hypot(dx, dz);
        const minDist = pr.radius + 0.42;
        if (d < minDist) {
          const nx = d > 0.001 ? dx / d : 1;
          const nz = d > 0.001 ? dz / d : 0;
          const into = moveVx * nx + moveVz * nz;
          const slide = into < -0.5 ? 0.1 : 0;
          px = limit(pr.x + nx * minDist - nz * slide, 8);
          pz = limit(pr.z + nz * minDist + nx * slide, 6);
          this.player.setTranslation(vec(px, pz), true);
        }
      }
    }
    this.pos = { x: px, z: pz };
    for (const e of [...this.enemies]) {
      const ep = e.body.translation();
      e.x = ep.x;
      e.z = ep.z;
      // Elastic Whip Wall-Slam & Prop-Slam bonus impact!
      if (e.knockTimer > 0 && e.hp > 0) {
        const hitWall = Math.abs(e.x) >= 7.55 || Math.abs(e.z) >= 5.55;
        const hitProp = !hitWall ? this.props.find((pr) => distance(e, pr) < pr.radius + (e.kind === 'boss' ? 0.95 : 0.65)) : undefined;
        if (hitWall || hitProp) {
          e.knockTimer = 0;
          e.stun = Math.max(e.stun, e.kind === 'boss' ? 0.85 : 1.1);
          this.hitStop = Math.max(this.hitStop, 0.052);
          this.sfx('shatter');
          vibrate(24);
          this.burst(e, '#ffcf4d');
          this.popup(e, 'NA PAREDE!', '#ffe45e', 1.0);
          if (hitProp) this.chipCover(hitProp, 2);
          const slamDmg = 2 + (this.hasPerk(0) ? 1 : 0) + (this.dailyMode && this.dailySpec?.modId === 'whip' ? 2 : 0);
          this.damage(e, slamDmg, 10, 'ult');
        }
      }
    }
    if (this.pendingSwing && (this.enemies.some((e) => distance(e, this.pos) < 3.25) || (wasLunging && this.lunge <= 0))) {
      this.pendingSwing = false;
      this.swingCool();
    }
    if (!this.playing) return;
    if (this.turret > 0) {
      const boss = this.boss;
      if (boss && distance(boss, this.device) < 1.35) {
        this.turret = 0;
        this.overdrive = 0;
        this.burst(this.device, '#ffcf4d');
        this.say('O chefe derrubou a torre!');
      } else if (this.bolts <= 0) {
        const superMode = this.overdrive > 0;
        const rateMul = this.hasPerk(2) ? 0.75 : 1;
        this.bolts = (superMode ? 0.28 : 0.62) * rateMul;
        this.shoot(this.device, this.auto(this.device), 12, true, superMode ? 2 : 1, superMode ? 0 : 4, 'turret');
      }
    }
    this.shots = this.shots.filter((s) => {
      if (!this.playing) return false;
      s.x += s.dx * (s.ally?dt:threatDt);
      s.z += s.dz * (s.ally?dt:threatDt);
      s.life -= s.ally?dt:threatDt;
      const canReflect = this.barrier > 0 || (this.reflect > 0 && this.reflectCharges > 0);
      if (s.ally) {
        const e = this.enemies.find((f) => distance(f, s) < (f.kind === 'boss' ? 1.45 : 0.95));
        if (e) {
          this.damage(e, s.dmg, s.charge, s.source === 'reflect' ? 'reflect' : s.source === 'turret' ? 'turret' : 'wise');
          return false;
        }
      } else {
        const cover = this.props.find((pr) => distance(pr, s) < pr.radius + 0.2);
        if (cover) {
          this.chipCover(cover, 1);
          return false;
        }
        if (distance(this.pos, s) < (canReflect ? 1.65 : 0.8)) {
          if (canReflect) {
            const perfectReflect = this.barrier <= 0;
            if (perfectReflect) {
              this.reflectCharges = Math.max(0, this.reflectCharges - 1);
              if (this.reflectCharges === 0) this.reflect = 0;
              // Wise perfect reflect synergy: instant dash reset + empowered Cool whip!
              this.cooldown = 0;
              this.empoweredWhip = 3.5;
            }
            const a = this.auto(s);
            s.dx = Math.sin(a) * 14;
            s.dz = Math.cos(a) * 14;
            s.ally = true;
            s.source = 'reflect';
            s.dmg = this.barrier > 0 ? 2 : 4 + this.atkUpgrade;
            s.charge = this.barrier > 0 ? 0 : 8;
            this.hitStop = Math.max(this.hitStop, 0.042);
            this.sfx('reflect');
            vibrate(22);
            this.burst(s, '#64dcf5');
            this.popup(this.pos, perfectReflect ? 'REFLETIU! +CHICOTE' : 'REFLETIU!', '#6ef7ff', 0.95);
            this.speak('alex', pickBark(ALEX_BARKS.reflect));
          } else {
            this.hit();
            return false;
          }
        }
      }
      return Math.abs(s.x) < 9 && Math.abs(s.z) < 7 && s.life > 0;
    });
    if(!this.playing)return
    this.fx = this.fx.filter((f) => (f.life -= dt) > 0);
    for (const c of [...this.coins])
      if (distance(c, this.pos) < 1.15) {
        this.coins = this.coins.filter((o) => o !== c);
        this.earned++;
        this.sfx('pick');
        vibrate(8);
        this.burst(c, '#ffcf4d');
        if (this.arcade) this.coins.push({ x: Math.random() * 14 - 7, z: Math.random() * 10 - 5 });
      }
    for (const h of [...this.hearts])
      if (distance(h, this.pos) < 1.2) {
        this.hearts = this.hearts.filter((o) => o !== h);
        if (this.hp < this.max) {
          this.hp = Math.min(this.max, this.hp + 1);
          this.popup(h, '+1 ♥', '#ff7997', 0.95);
          this.speak('alex', pickBark(ALEX_BARKS.heal));
        } else {
          this.earned++;
          this.popup(h, '+1 NOVELO', '#ffcf4d', 0.85);
        }
        this.sfx('pick');
        vibrate(12);
        this.burst(h, '#ff7997');
      }
    if (this.arcade && (this.remaining -= dt) <= 0) {
      this.save.best = Math.max(this.save.best, this.earned);
      this.persist();
      this.open('score');
    }
  }
}
