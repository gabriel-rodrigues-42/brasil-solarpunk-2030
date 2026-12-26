import { useEffect, useReducer, useRef, useState, type PointerEvent, Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import R from '@dimforge/rapier3d-compat';
import {
  ArrowRight,
  Play,
  BookOpen,
  Volume2,
  VolumeX,
  Music,
  House,
  Shield as ShieldIcon,
  Gamepad2,
  X,
  Pause,
  Star,
  Glasses,
  HardHat,
  Search,
  Scissors,
  Wind,
  Hand,
  Lock,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Heart,
  Shirt,
  Map,
  Disc3,
  Share2,
  Trophy,
  Target,
  Magnet,
  Zap,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import './style.css';
import {
  Game,
  roles,
  powers,
  colors,
  formatRushTime,
  rushMedal,
  arcadeMedal,
  PERK_COST,
  PERK_INFO,
  type Role,
} from './engine';
import { dailyMedal, getDailyChallenge } from './daily';
import { SOCK_SKINS, isSkinUnlocked, totalStars } from './skins';
import { missions } from './briefing';
import { cases } from './cases';
import { Input } from './input';
import { unlock, quiet, music, chapterMusicMood } from './audio';
import { Stage } from './Stage';
import { SurfersStage } from './surfers/SurfersStage';
import { SURFERS_MAPS, SURFERS_UPGRADES, surfersMedal } from './surfers/maps';
import type { SurfersMapId } from './surfers/types';
import { Repair } from './repairs';
import { shareVictoryCard } from './shareCard';

const roleIcons = [Glasses, Search, HardHat];
const game = createRoot(document.getElementById('root')!);
function Volume({ g }: { g: Game }) {
  return (
    <button
      className="round"
      aria-label={g.save.muted ? 'Ativar som e vozes' : 'Silenciar tudo'}
      title={g.save.muted ? 'Ativar som e vozes' : 'Silenciar tudo'}
      onClick={() => {
        g.save.muted = !g.save.muted;
        g.persist();
        quiet();
        g.sfx('pick');
      }}
    >
      {g.save.muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
}
function MusicToggle({ g }: { g: Game }) {
  const active = !g.save.muted && !g.save.musicOff;
  return (
    <button
      className={'round' + (active ? '' : ' off')}
      aria-label={g.save.musicOff ? 'Ativar música' : 'Desligar música'}
      aria-pressed={active}
      title={g.save.musicOff ? 'Ativar música' : 'Desligar música'}
      onClick={() => {
        g.toggleMusic();
        if (g.save.musicOff) music('off');
        g.sfx('switch');
      }}
    >
      <Music />
    </button>
  );
}
function Assistance({g}:{g:Game}){
 return <button className="assist" aria-pressed={g.save.assist} onClick={()=>g.toggleAssist()}>
 <ShieldIcon/><span>Assistência {g.save.assist?'ligada':'desligada'}<small>Inimigos mais lentos e proteção extra após um golpe.</small></span></button>
}
function Title({ g }: { g: Game }) {
  return (
    <div className="title" data-menu>
      <div className="studio">
        <Gamepad2 /> GALERA GAMES
      </div>
      <div className="logo">
        <h1>
          <span>Alex</span>
          <em>e as</em>
          <b>Meias-Verdades</b>
        </h1>
        <div className="byline">
          Uma meia. Três personalidades.
          <br />
          Um país inteiro pra desenrolar.
        </div>
        <div className="mainButtons">
          <button
            className="primary"
            onClick={() => {
              const firstRun = !g.save.chapter && g.save.stars.every((s) => s === 0);
              g.enter(firstRun ? 1 : g.save.chapter);
            }}
          >
            <Play fill="currentColor" />
            {g.save.chapter ? (g.save.checkpoints[g.save.chapter - 1] ? 'Continuar' : 'Reabrir caso') : 'Jogar'}
            <ArrowRight />
          </button>
          <button className="outline" onClick={() => g.enter(0)}>
            <House />
            Lavanderia
          </button>
          <button className="outline" onClick={() => g.open('help')}>
            <BookOpen />
            Como jogar
          </button>
        </div>
      </div>
      <div className="corner">
        <MusicToggle g={g} />
        <Volume g={g} />
      </div>
      <div className="season">
        TEMPORADA 01 <i /> 6 CASOS
      </div>
    </div>
  );
}
function Stars({ n }: { n: number }) {
  return (
    <span className="stars">
      {[1, 2, 3].map((i) => (
        <Star key={i} size={19} fill={n >= i ? '#ffbf35' : 'transparent'} />
      ))}
    </span>
  );
}
function Stick({ input }: { input: Input }) {
  const pointerIdRef = useRef<number | null>(null);
  const update = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const k = Math.max(r.width * 0.29, Math.hypot(x, y));
    input.x = x / k;
    input.y = y / k;
    el.style.setProperty('--x', input.x * 60 + '%');
    el.style.setProperty('--y', input.y * 60 + '%');
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    input.x = input.y = 0;
    e.currentTarget.removeAttribute('style');
  };
  return (
    <div
      className="stick"
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        e.preventDefault();
        unlock();
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic events may skip capture */
        }
        update(e);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        update(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div />
    </div>
  );
}
function tapProps(fn: () => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      unlock();
      fn();
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) {
        unlock();
        fn();
      }
    },
  };
}
function Hud({ g, input }: { g: Game; input: Input }) {
  const attackPointerRef = useRef<number | null>(null);
  const [attackPressed, setAttackPressed] = useState(false);
  const c = cases[g.chapter - 1],
    boss = g.boss;
  const m=missions[g.chapter-1]
  const atTarget=g.target
  const swap=atTarget&&g.role!==atTarget.role
  const prompt =
    g.arcade || boss ? '' : !g.chapter ? g.near?.name || 'Escolher caso' : g.found[0] ? 'Ver pistas' :g.enemies.length?'':swap?'Usar '+roles[atTarget.role]:atTarget?.label;
  const hint = g.arcade
    ? 'Pegue os novelos!'
    : !c
      ? 'Escolha um caso ou explore a lavanderia'
      : boss
        ? m.boss
        : g.enemies.length
          ? (g.time<5&&g.chapter===1 ? 'Segure o ataque e chegue perto' : 'Derrote os guardas · ' + g.enemies.length)
          : g.found[0]
            ? 'Ligue as pistas'
            : g.stage===2?m.repair+' com Engenheiro':'Leve Wise até a pista azul';
  const releaseAttack = (e: PointerEvent<HTMLButtonElement>) => {
    if (attackPointerRef.current !== e.pointerId) return;
    attackPointerRef.current = null;
    input.hold = false;
    setAttackPressed(false);
  };
  return (
    <div className="hud">
      <div className="top">
        <div className="readout">
          <small>
            {g.dailyMode && g.dailySpec
              ? `DIÁRIO #${g.dailySpec.code} • ${g.rushIndex}/${g.rushQueue.length}`
              : g.bossRush
                ? `MARATONA • CHEFE ${g.rushIndex}/${g.rushQueue.length || 6}`
                : g.arcade
                  ? 'FLIPERAMA'
                  : c
                    ? 'CASO 0' + g.chapter + ' • ' + (boss ? 'CHEFE' : 'PISTA ' + g.stage + '/3')
                    : 'LAVANDERIA DO ALEX'}
          </small>
          {c ? (
            <>
              <strong>{c.title}</strong>
              <div className="life" aria-label={g.hp+' de '+g.max+' pontos de vida'}>
                {Array.from({ length: g.max }, (_, i) => (
                  <Heart key={i} size={17} fill={i < g.hp ? '#ff795f' : 'transparent'} />
                ))}
              </div>
            </>
          ) : g.arcade ? (
            <strong>{Math.ceil(g.remaining)} s</strong>
          ) : (
            <strong>{g.save.stars.filter(Boolean).length} de 6 casos</strong>
          )}
        </div>
        <div className="tools">
          <span className="thread" aria-label={g.bossRush ? 'Cronômetro' : 'Novelos'}>
            {g.bossRush ? <Trophy /> : <Disc3 />}
            {g.bossRush ? formatRushTime(g.rushTime) : g.chapter ? g.earned + '/9' : g.arcade ? g.earned : g.save.yarn}
          </span>
          {!g.chapter && !g.arcade && (
            <button className="round" aria-label="Guarda-roupa" {...tapProps(() => g.open('wardrobe'))}>
              <Shirt />
            </button>
          )}
          <button className="round" aria-label="Pausar" {...tapProps(() => g.open('pause'))}>
            <Pause fill="currentColor" />
          </button>
        </div>
      </div>
      {boss && (
        <div className={boss.hp <= boss.max / 2 ? 'boss enraged' : 'boss'}>
          <span className="bossHead">
            {c.boss}
            {boss.hp <= boss.max / 2 && <em className="phase">FASE 2</em>}
          </span>
          <progress value={boss.hp} max={boss.max} />
        </div>
      )}
      <div className={'objective'+(g.danger.length?' warning':'')} aria-live="polite">
        {g.ttl > 0 ? g.message : hint}
      </div>
      {g.bark && (
        <div className={'bark ' + (g.bark.speaker === 'boss' ? 'isBoss' : 'isAlex') + (boss ? ' underBoss' : '')} role="status" aria-live="off">
          <b>{g.bark.name}</b>
          <span>“{g.bark.text}”</span>
        </div>
      )}
      <div className="roles">
        {roleIcons.map((Icon, i) => (
          <button
            key={i}
            className={(g.role === i ? 'on' : '')+(!g.enemies.length && g.markers[0]?.role===i && g.role!==i?' needed':'')}
            style={{ '--role': colors[i] } as React.CSSProperties}
            aria-label={roles[i]}
            aria-pressed={g.role === i}
            {...tapProps(() => g.equip(i as Role))}
          >
            <Icon />
            <span>{roles[i]}</span>
            <kbd>{input.pad ? 'Y' : i + 1}</kbd>
          </button>
        ))}
      </div>
      <Stick input={input} />
      {prompt && (
        <button className="primary interact" {...tapProps(() => g.use())}>
          <Hand />
          {prompt}
          <kbd>{input.pad ? 'A' : 'E'}</kbd>
        </button>
      )}
      <div className="actions">
        {c && (
          <button
            aria-label={powers[g.role]}
            title={powers[g.role]}
            className={'ult' + (g.charge >= 100 ? ' ready' : '')}
            {...tapProps(() => g.ultimate())}
          >
            <Sparkles />
            <span>{g.charge === 100 ? 'Usar!' : g.charge + '%'}</span>
            <kbd>{input.pad ? 'RB' : 'R'}</kbd>
          </button>
        )}
        <button aria-label="Salto" className={'jump' + (g.cooldown > 0 ? ' cool' : '')} {...tapProps(() => g.jump())}>
          <Wind />
          <span>Saltar</span>
          <kbd>{input.pad ? 'B' : 'Espaço'}</kbd>
        </button>
        {!g.arcade && (
          <button
            className={'attack' + (attackPressed ? ' pressed' : '')}
            aria-label="Atacar"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              unlock();
              attackPointerRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* synthetic events may skip capture */
              }
              input.hold = true;
              setAttackPressed(true);
              g.fire();
            }}
            onPointerUp={releaseAttack}
            onPointerCancel={releaseAttack}
            onLostPointerCapture={releaseAttack}
            onClick={(e) => {
              if (e.detail === 0) {
                unlock();
                g.fire();
              }
            }}
          >
            <Scissors />
            <span>{['Golpe', 'Refletir', 'Torre'][g.role]}</span>
            <kbd>{input.pad ? 'X' : 'J'}</kbd>
          </button>
        )}
      </div>
    </div>
  );
}
type GestureCue = { id: number; kind: 'left' | 'right' | 'up' | 'down' | 'throw'; x: number; y: number };

function SurfersHud({ g }: { g: Game }) {
  const run = g.surfers;
  const hudRef = useRef<HTMLDivElement | null>(null);
  const cueIdRef = useRef(1);
  const [cue, setCue] = useState<GestureCue | null>(null);
  const cueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashCue = (kind: GestureCue['kind'], x: number, y: number) => {
    setCue({ id: cueIdRef.current++, kind, x, y });
    if (cueTimerRef.current) clearTimeout(cueTimerRef.current);
    cueTimerRef.current = setTimeout(() => setCue(null), 240);
  };

  useEffect(() => {
    const el = hudRef.current;
    if (!el || !run) return;

    type GestureTrack = {
      id: number;
      x: number;
      y: number;
      startX: number;
      startY: number;
      startTime: number;
      swiped: boolean;
      lastSwipeAt: number;
    };

    let activeTouch: GestureTrack | null = null;
    let activePointer: GestureTrack | null = null;

    const triggerSwipe = (track: GestureTrack, cx: number, cy: number) => {
      const dx = cx - track.x;
      const dy = cy - track.y;
      if (Math.hypot(dx, dy) < 16) return;
      const now = performance.now();
      if (track.swiped && now - track.lastSwipeAt < 105) return;
      track.swiped = true;
      track.lastSwipeAt = now;
      track.x = cx;
      track.y = cy;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) {
          run.moveLeft();
          flashCue('left', cx, cy);
        } else {
          run.moveRight();
          flashCue('right', cx, cy);
        }
      } else {
        if (dy < 0) {
          run.jump();
          flashCue('up', cx, cy);
        } else {
          run.roll();
          flashCue('down', cx, cy);
        }
      }
    };

    const finishGesture = (track: GestureTrack, cx: number, cy: number) => {
      if (
        !track.swiped &&
        Math.hypot(cx - track.startX, cy - track.startY) < 16 &&
        performance.now() - track.startTime < 280
      ) {
        run.throwItem();
        flashCue('throw', cx, cy);
      }
    };

    // Native non-passive touch handlers guarantee iOS Safari NEVER drops/cancels fast swipes!
    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      e.preventDefault();
      unlock();
      if (activeTouch) return;
      const t = e.changedTouches[0];
      if (!t) return;
      activeTouch = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        startX: t.clientX,
        startY: t.clientY,
        startTime: performance.now(),
        swiped: false,
        lastSwipeAt: 0,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeTouch) return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouch.id) {
          triggerSwipe(activeTouch, t.clientX, t.clientY);
          break;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!activeTouch) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouch.id) {
          finishGesture(activeTouch, t.clientX, t.clientY);
          activeTouch = null;
          break;
        }
      }
    };

    const onTouchCancel = () => {
      activeTouch = null;
    };

    // Non-touch pointer fallback (desktop mouse / stylus drag & tap-to-throw)
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      e.preventDefault();
      unlock();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events may skip capture */
      }
      activePointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        swiped: false,
        lastSwipeAt: 0,
      };
    };

    const onPointerMove = (e: globalThis.PointerEvent) => {
      if (!activePointer || e.pointerId !== activePointer.id) return;
      triggerSwipe(activePointer, e.clientX, e.clientY);
    };

    const onPointerUp = (e: globalThis.PointerEvent) => {
      if (!activePointer || e.pointerId !== activePointer.id) return;
      finishGesture(activePointer, e.clientX, e.clientY);
      activePointer = null;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      if (cueTimerRef.current) clearTimeout(cueTimerRef.current);
    };
  }, [run]);

  if (!run) return null;

  const canThrow = run.ammo > 0;
  const targetLocked = canThrow && run.hasBarricadeAhead;
  const highSpeed = run.speed >= 22 || run.boardTimer > 0;
  const dangerChase = run.stumbled && run.chaserTimer > 0;

  return (
    <div ref={hudRef} className={'hud surfersHud' + (highSpeed ? ' fast' : '') + (dangerChase ? ' chased' : '')}>
      <div className="top">
        <div className="readout surfersReadout">
          <small>
            SURFERS • {run.map.name.toUpperCase()}
            {run.multiplier > 1 ? ` • ×${run.multiplier}` : ''}
          </small>
          <strong>
            {Math.floor(run.score).toLocaleString('pt-BR')} pts · {Math.floor(run.distance)}m
          </strong>
        </div>
        <div className="tools">
          <span className="thread" aria-label="Novelos coletados">
            <Disc3 />
            {run.yarn}
          </span>
          <button className="round" aria-label="Pausar" {...tapProps(() => g.close())}>
            <Pause fill="currentColor" />
          </button>
        </div>
      </div>

      {/* Active Track Accessories */}
      {(run.magnetTimer > 0 || run.boardTimer > 0 || run.springTimer > 0) && (
        <div className="surfersPowers" aria-live="off">
          {run.magnetTimer > 0 && (
            <span className="powerPill magnet">
              <Magnet size={14} /> Ímã {Math.ceil(run.magnetTimer)}s
            </span>
          )}
          {run.boardTimer > 0 && (
            <span className="powerPill board">
              <ShieldIcon size={14} /> Tábua {Math.ceil(run.boardTimer)}s
            </span>
          )}
          {run.springTimer > 0 && (
            <span className="powerPill spring">
              <Zap size={14} /> Mola ×2 {Math.ceil(run.springTimer)}s
            </span>
          )}
        </div>
      )}

      {run.callout && (
        <div className="objective surfersCallout" style={{ borderColor: run.callout.color }} aria-live="polite">
          {run.callout.text}
        </div>
      )}

      {/* Subtle onboarding pill at very bottom — disappears immediately on 1st gesture! */}
      {!run.hadInput && run.time < 3.6 && (
        <div className="surfersMiniHint" aria-live="off">
          Deslize ←→↑↓ · Toque = arremessar
        </div>
      )}

      {/* Instant visual gesture confirmation ripple right under the finger */}
      {cue && (
        <div
          key={cue.id}
          className={'gestureCue ' + cue.kind}
          style={{ left: cue.x, top: cue.y }}
          aria-hidden="true"
        >
          {cue.kind === 'left' && <ChevronLeft size={28} />}
          {cue.kind === 'right' && <ChevronRight size={28} />}
          {cue.kind === 'up' && <ChevronUp size={28} />}
          {cue.kind === 'down' && <ChevronDown size={28} />}
          {cue.kind === 'throw' && <Target size={28} />}
        </div>
      )}

      {/* Clean translucent stationary Throw button (never shifts under thumb!) */}
      <div className="surfersThrowWrap">
        <button
          className={'surfersThrowBtn' + (targetLocked ? ' locked' : '') + (!canThrow ? ' empty' : '')}
          aria-label="Arremessar"
          {...tapProps(() => {
            run.throwItem();
            flashCue('throw', window.innerWidth - 62, window.innerHeight - 66);
          })}
        >
          <Target size={22} />
          <span>Arremessar</span>
          <b className="ammoBadge">{run.ammo}</b>
          <kbd>J</kbd>
        </button>
      </div>
    </div>
  );
}
function Dialog({ g }: { g: Game }) {
  const c = cases[g.chapter - 1];
  const [album, setAlbum] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [bustedIdx, setBustedIdx] = useState<number | null>(null);
  const [machineTab, setMachineTab] = useState<'cases' | 'surfers'>(g.machineTab);
  const [wardrobeTab, setWardrobeTab] = useState<'combat' | 'surfers'>('combat');
  useEffect(() => {
    setShareNote('');
    setBustedIdx(null);
    if (g.panel === 'cases') setMachineTab(g.machineTab);
  }, [g.panel, g.chapter, g.machineTab]);
  const triggerShare = async (opts: Parameters<typeof shareVictoryCard>[0]) => {
    const res = await shareVictoryCard(opts);
    if (res === 'shared') setShareNote('Card pronto para compartilhar!');
    else if (res === 'downloaded') setShareNote('Card PNG salvo no aparelho!');
  };
  const home = (
    <button onClick={() => g.enter(0)}>
      <House />
      Lavanderia
    </button>
  );
  const line = (text: string, go: () => void) => (
    <button className="primary" onClick={go}>
      {text}
      <ArrowRight />
    </button>
  );
  const clues = (i: number) => (
    <ol>
      {cases[i].clues.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ol>
  );
  const mission=missions[g.chapter-1]
  const point=g.checkpoint
  const where=g.boss?'Confronto com '+c.boss:g.stage===2?mission?.repair:'Pista '+g.stage+' de 3'
  const body = () => {
    switch (g.panel) {
      case 'resume':
        return <><small>CASO 0{g.chapter} • PROGRESSO SALVO</small><h2>{c.title}</h2>
          <p>{where} · {g.earned} novelos — {g.boss?mission.boss:mission.threat}</p>
          <div className="dialogActions">{line('Continuar',()=>g.close())}{home}</div>
          <details><summary>Rever as pistas ({point?.clues ?? 0})</summary><ol>{c.clues.slice(0,point?.clues).map(k=><li key={k}>{k}</li>)}</ol></details>
          <Assistance g={g}/>
        </>
      case 'pause':
        return (
          <>
            <small>FIO DA MEADA</small>
            <h2>Pausa</h2>
            <div className="dialogActions">
              {line('Continuar', () => g.close())}
              <button onClick={() => g.open('help')}>
                <BookOpen />
                Como jogar
              </button>
            </div>
            {g.chapter || g.arcade || g.bossRush ? (
              <>
                {home}
                <p className="hintNote">
                  {g.bossRush
                    ? 'Sair encerra a Maratona dos Chefes.'
                    : g.arcade
                      ? 'Sair encerra a partida.'
                      : point && g.saved
                        ? 'Você volta ao último ponto salvo. Os novelos desta rodada serão perdidos.'
                        : 'O caso recomeçará da primeira pista.'}
                </p>
              </>
            ) : (
              <div className="dialogActions">
                <button onClick={() => g.open('cases')}>
                  <Map />
                  Escolher caso
                </button>
                <button onClick={() => g.open('title')}>Menu inicial</button>
              </div>
            )}
            <div className="pauseFooter">
              {!g.arcade && <Assistance g={g} />}
              <button
                className="qualityBtn"
                aria-label="Qualidade gráfica"
                onClick={() => {
                  g.cycleQuality();
                  g.sfx('switch');
                }}
              >
                <span>Gráficos</span>
                <small>{g.save.quality === 'high' ? 'Alta' : g.save.quality === 'low' ? 'Leve' : 'Auto'}</small>
              </button>
              <MusicToggle g={g} />
              <Volume g={g} />
            </div>
          </>
        );
      case 'help':
        return (
          <>
            <small>MANUAL DA LAVANDERIA</small>
            <h2>Como jogar</h2>
            <p>
              Encontre três pistas e desmonte a desculpa do chefe. Pegue 9 novelos e acerte de primeira para ganhar as
              três estrelas.
            </p>
            <div className="guide">
              {[
                'Golpe elástico de perto',
                'Examina pistas, atira e reflete projéteis',
                'Conserta máquinas e monta torres',
              ].map((v, i) => (
                <p key={i}>
                  <b>
                    {i + 1} · {roles[i]}
                  </b>{' '}
                  — {v}
                </p>
              ))}
            </div>
            <p>
              Use os botões na tela ou segure J para atacar. O alvo é automático. O salto evita golpes. Carregue o poder
              acertando inimigos.
            </p>
            <table>
              <tbody>
                {[
                  ['Mover', 'WASD / setas', 'Analógico'],
                  ['Interagir', 'E', 'A'],
                  ['Golpear', 'J', 'X'],
                  ['Saltar', 'Espaço', 'B'],
                  ['Trocar', 'Q ou 1–3', 'Y'],
                  ['Poder', 'R', 'RB'],
                  ['Pausar', 'Esc', 'Menu'],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((v) => (
                      <td key={v}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {line('Entendi', () => g.close())}
          </>
        );
      case 'cases':
        return (
          <>
            <small>MÁQUINA DE AVENTURAS</small>
            <h2>{machineTab === 'cases' ? 'Escolha um caso' : 'Alex Surfers'}</h2>
            <div className="modeTabs" role="tablist" aria-label="Modos de jogo">
              <button
                role="tab"
                aria-selected={machineTab === 'cases'}
                className={machineTab === 'cases' ? 'primary' : ''}
                onClick={() => {
                  g.machineTab = 'cases';
                  setMachineTab('cases');
                  g.sfx('switch');
                }}
              >
                <Search size={15} />
                Investigação (6)
              </button>
              <button
                role="tab"
                aria-selected={machineTab === 'surfers'}
                className={machineTab === 'surfers' ? 'primary' : ''}
                onClick={() => {
                  g.machineTab = 'surfers';
                  setMachineTab('surfers');
                  g.sfx('switch');
                }}
              >
                <Zap size={15} />
                Alex Surfers (3)
              </button>
            </div>
            {machineTab === 'cases' ? (
              <>
                <div className="casesList">
                  {cases.map((v, i) => (
                    <button key={v.title} className="case" disabled={i >= g.next} onClick={() => g.enter(i + 1)}>
                      <b>0{i + 1}</b>
                      <span>
                        {v.title}
                        {g.save.checkpoints[i] && (
                          <small className="continue">Continuar • {g.save.checkpoints[i]?.clues}/3 pistas</small>
                        )}
                      </span>
                      {i >= g.next ? <Lock /> : <Stars n={g.save.stars[i]} />}
                      <ChevronRight />
                    </button>
                  ))}
                </div>
                <p className="hintNote">Conclua cada investigação para liberar a seguinte.</p>
              </>
            ) : (
              <>
                <div className="surfersMapList">
                  {SURFERS_MAPS.map((m) => {
                    const bestPts = g.save.surfersBest[m.id] ?? 0;
                    const bestDist = g.save.surfersDist[m.id] ?? 0;
                    const medal = bestDist > 0 ? surfersMedal(bestDist, m.goalDist) : null;
                    return (
                      <button
                        key={m.id}
                        className="surfersMapBtn"
                        onClick={() => g.enterSurfers(m.id as SurfersMapId)}
                      >
                        <span className="mapBadge" style={{ background: m.accentBadge }}>
                          0{m.id + 1}
                        </span>
                        <span className="mapInfo">
                          <strong>
                            {m.name} <em>· {m.subtitle}</em>
                          </strong>
                          <small>
                            {bestPts > 0
                              ? `Recorde: ${bestPts.toLocaleString('pt-BR')} pts (${bestDist}m)${medal ? ' · ' + medal.label : ''}`
                              : `Meta: ${m.goalDist}m · ${m.barricadeName}`}
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                    );
                  })}
                </div>
                <p className="hintNote">
                  Colete novelos, pegue acessórios na pista e arremesse carimbos nas barricadas! Novelos e skins são
                  compartilhados com a Lavanderia.
                </p>
              </>
            )}
          </>
        );
      case 'wardrobe': {
        const earnedStars = totalStars(g.save.stars);
        return (
          <>
            <small>{g.save.yarn} NOVELOS • {earnedStars}/18 ★</small>
            <h2>Guarda-roupa</h2>
            <div className="looks">
              {roleIcons.map((I, i) => (
                <button className={i === g.role ? 'primary' : ''} key={i} onClick={() => g.equip(i as Role)}>
                  <I />
                  {roles[i]}
                </button>
              ))}
            </div>
            <div className="skinsRow" role="group" aria-label="Skins de meia">
              {SOCK_SKINS.map((sk) => {
                const unlocked = isSkinUnlocked(sk.id, g.save.stars);
                const active = g.save.skin === sk.id;
                return (
                  <button
                    key={sk.id}
                    className={'skinBtn' + (active ? ' primary' : '')}
                    disabled={!unlocked}
                    title={unlocked ? sk.name : `${sk.name} (${sk.starsRequired}★)`}
                    onClick={() => g.equipSkin(sk.id)}
                  >
                    <i className="swatch" style={{ background: sk.swatch }} />
                    <span>{unlocked ? sk.name.split(' ')[0] : sk.starsRequired + '★'}</span>
                  </button>
                );
              })}
            </div>
            <div className="modeTabs miniTabs" role="tablist" aria-label="Upgrades do guarda-roupa">
              <button
                role="tab"
                aria-selected={wardrobeTab === 'combat'}
                className={wardrobeTab === 'combat' ? 'primary' : ''}
                onClick={() => setWardrobeTab('combat')}
              >
                Combate
              </button>
              <button
                role="tab"
                aria-selected={wardrobeTab === 'surfers'}
                className={wardrobeTab === 'surfers' ? 'primary' : ''}
                onClick={() => setWardrobeTab('surfers')}
              >
                Alex Surfers
              </button>
            </div>
            {wardrobeTab === 'combat' ? (
              <>
                <div className="upgradesGrid">
                  {['Golpe +', 'Vida +', 'Salto +'].map((s, i) => {
                    const n = g.save.upgrades[i],
                      cost = n * 4 + 4;
                    return (
                      <button key={s} disabled={n === 2 || g.save.yarn < cost} onClick={() => g.buy(i)}>
                        <span>
                          {s} {n}/2
                        </span>
                        <small>{n === 2 ? 'Máx.' : `🧶 ${cost}`}</small>
                      </button>
                    );
                  })}
                </div>
                <div className="perksGrid" role="group" aria-label="Perks de persona">
                  {PERK_INFO.map((pk, i) => {
                    const owned = g.save.perks[i];
                    return (
                      <button
                        key={pk.name}
                        className={owned ? 'primary perkBtn' : 'perkBtn'}
                        disabled={owned || g.save.yarn < PERK_COST}
                        title={pk.desc}
                        onClick={() => g.buyPerk(i as 0 | 1 | 2)}
                      >
                        <span>{pk.name}</span>
                        <small>{owned ? 'Ativo ✓' : `🧶 ${PERK_COST}`}</small>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="upgradesGrid">
                  {SURFERS_UPGRADES.map((u, i) => {
                    const n = g.save.surfersUpgrades[i],
                      cost = n * 4 + 4;
                    return (
                      <button
                        key={u.name}
                        title={u.desc}
                        disabled={n === 2 || g.save.yarn < cost}
                        onClick={() => g.buySurfersUpgrade(i as 0 | 1 | 2)}
                      >
                        <span>
                          {u.name} {n}/2
                        </span>
                        <small>{n === 2 ? 'Máx.' : `🧶 ${cost}`}</small>
                      </button>
                    );
                  })}
                </div>
                <p className="hintNote">
                  Ímã + aumenta Ímã e Mola · Tábua + aumenta a Tábua de Passar · Munição + dá mais Carimbos no início.
                </p>
              </>
            )}
          </>
        );
      }
      case 'album':
        return (
          <>
            <small>ARQUIVO</small>
            <h2>Mural de pistas</h2>
            {!g.save.stars[0] ? (
              <p>Ao concluir um caso, suas provas aparecem aqui.</p>
            ) : (
              <>
                {cases.map((v, i) =>
                  g.save.stars[i] ? (
                    <button key={i} onClick={() => setAlbum(i)}>
                      {v.title}
                      <Stars n={g.save.stars[i]} />
                    </button>
                  ) : null,
                )}
                <h3>{cases[album].title}</h3>
                {clues(album)}
              </>
            )}
          </>
        );
      case 'arcade':
      case 'score': {
        const medal = arcadeMedal(g.panel === 'score' ? g.earned : g.save.best);
        const rushBestText = g.save.rushBest > 0 ? formatRushTime(g.save.rushBest / 10) : '--:--.-';
        const rushBestMedal = g.save.rushBest > 0 ? rushMedal(g.save.rushBest / 10).label : '';
        const daily = getDailyChallenge();
        const dailyBest = g.save.dailyDate === daily.dateKey && g.save.dailyBest > 0 ? formatRushTime(g.save.dailyBest / 10) : '--:--.-';
        return (
          <>
            <small>FLIPERAMA DA LAVANDERIA</small>
            <h2>{g.panel === 'arcade' ? 'Escolha o desafio!' : g.earned + ' novelos!'}</h2>
            <div className="arcadeModes">
              <div className="modeCard">
                <strong>Desafio Diário #{daily.code} (3 chefes)</strong>
                <p>
                  {daily.modTitle} · Recorde hoje: {dailyBest}
                </p>
                <button className="primary" onClick={() => g.enterDailyChallenge()}>
                  <Sparkles />
                  Jogar Diário
                  <ArrowRight />
                </button>
              </div>
              <div className="arcadeSplit">
                <div className="modeCard">
                  <strong>Corre, Alex! (30 s)</strong>
                  <p>Recorde: {g.save.best}{medal ? ` (${medal})` : ''}</p>
                  {line(g.panel === 'score' ? 'De novo' : 'Correr', () => g.enter(0, true))}
                </div>
                <div className="modeCard">
                  <strong>Maratona (6×)</strong>
                  <p>
                    Melhor: {rushBestText}
                    {rushBestMedal ? ` (${rushBestMedal})` : ''}
                  </p>
                  <button className="primary" onClick={() => g.enterBossRush()}>
                    <Trophy />
                    Maratona
                  </button>
                </div>
              </div>
            </div>
            {home}
          </>
        );
      }
      case 'rushWin': {
        const isDaily = g.dailyMode && g.dailySpec;
        const medal = isDaily ? dailyMedal(g.rushTime) : rushMedal(g.rushTime);
        const timeText = formatRushTime(g.rushTime);
        return (
          <>
            <small>
              {isDaily ? `DESAFIO DIÁRIO #${g.dailySpec!.code}` : 'MARATONA DOS CHEFES'} •{' '}
              {g.rushNewRecord ? 'NOVO RECORDE!' : 'CONCLUÍDA'}
            </small>
            <div className="verdictHead">
              <h2>Medalha de {medal.label}!</h2>
              <Stars n={medal.stars} />
            </div>
            <blockquote>
              {isDaily
                ? `“Desafio #${g.dailySpec!.code} (${g.dailySpec!.modTitle}) zerado em ${timeText}! Quero ver bater essa!”`
                : `“Os seis chefões caíram em sequência em ${timeText}! O Brasil inteiro está passado a ferro.”`}
            </blockquote>
            <p className="rewardLine">
              <strong>Tempo: {timeText}</strong>
              <span className="goal">
                {isDaily ? ' · Ouro ≤ 00:55 · Prata ≤ 01:20' : ' · Ouro ≤ 01:55 · Prata ≤ 02:35'}
              </span>
            </p>
            <div className="dialogActions">
              {line('Jogar de novo', () => (isDaily ? g.enterDailyChallenge() : g.enterBossRush()))}
              <button
                onClick={() =>
                  void triggerShare({
                    chapter: isDaily ? -2 : -1,
                    title: isDaily ? `Desafio Diário #${g.dailySpec!.code}` : 'Maratona dos Chefes',
                    stars: medal.stars,
                    maxStars: 3,
                    quote: isDaily
                      ? `Venci o Desafio Diário #${g.dailySpec!.code} (${g.dailySpec!.modTitle}) em ${timeText}!`
                      : `Venci todos os 6 chefões em sequência em ${timeText} com medalha de ${medal.label}!`,
                    skin: g.save.skin,
                    rushMedal: medal.label,
                    rushTimeText: timeText,
                    dailyCode: isDaily ? g.dailySpec!.code : undefined,
                  })
                }
              >
                <Share2 />
                {shareNote ? 'Salvo!' : 'Card'}
              </button>
              {home}
            </div>
            {shareNote && <p className="hintNote">{shareNote}</p>}
          </>
        );
      }
      case 'intro':
        return (
          <>
            <small>ALEX COOL • CASO 0{g.chapter}</small>
            <h2>{c.title}</h2>
            <blockquote>“{c.intro}”</blockquote>
            <p>{g.chapter===1?'Segure o ataque (J ou X) perto dos guardas. Depois, use a lupa de Wise na pista azul.':mission.threat}</p>
            {line('Investigar', () => g.close())}
          </>
        );
      case 'clue':
        return (
          <>
            <small>PISTA 0{g.stage} / 03 {g.saved?'• SALVA':''}</small>
            <h2>{g.clue === 1 ? 'Belo conserto!' : 'Olha o que achei!'}</h2>
            <blockquote>{c.clues[g.clue]}</blockquote>
            <p>{g.stage===1?mission.repair+' com o capacete do Engenheiro.':g.stage===2?'Procure a última pista com Wise.':'Compare as três pistas para derrubar o escudo do chefe.'}</p>
            {line(g.stage === 3 ? 'Ligar as pistas' : 'Seguir o fio', () => g.follow())}
          </>
        );
      case 'repair':
        return <Repair chapter={g.chapter} onSolved={() => g.collect()} />;
      case 'deduce':
        return (
          <>
            <small>CADÊ O RECIBO? • {c.boss.toUpperCase()}</small>
            <h2>{c.question}</h2>
            <p className="excuseLine">
              <b>{c.boss}:</b> {c.excuse}
            </p>
            {clues(g.chapter - 1)}
            {bustedIdx !== null ? (
              <div className="bustedStamp" role="status">
                <strong>DESMENTIDO!</strong>
                <span>{c.roasts[c.correct]}</span>
              </div>
            ) : (
              <>
                {g.wrong !== -1 && (
                  <p className="roastNote" role="status">
                    {c.roasts[g.wrong]}
                  </p>
                )}
                {c.answers.map((s, i) => (
                  <button
                    key={i}
                    disabled={g.wrong === i}
                    onClick={() => {
                      if (i === c.correct) {
                        setBustedIdx(i);
                        setTimeout(() => g.answer(i, c.correct), 520);
                      } else {
                        g.answer(i, c.correct);
                      }
                    }}
                  >
                    {s}
                  </button>
                ))}
              </>
            )}
          </>
        );
      case 'lost':
        return (
          <>
            <small>
              {g.dailyMode && g.dailySpec
                ? `DIÁRIO #${g.dailySpec.code} • ${g.rushIndex}/${g.rushQueue.length}`
                : g.bossRush
                  ? `MARATONA DOS CHEFES • CHEFE ${g.rushIndex}/${g.rushQueue.length || 6}`
                  : 'ACABARAM OS PONTOS'}
            </small>
            <h2>Deu um nó!</h2>
            <p>Use a torre do Engenheiro para marcar o chefe e reflita tiros com Wise para carregar o Chicote.</p>
            <div className="dialogActions">
              <button
                className="primary"
                onClick={() =>
                  g.dailyMode ? g.enterDailyChallenge() : g.bossRush ? g.enterBossRush() : g.enter(g.chapter)
                }
              >
                <RotateCcw />
                {g.dailyMode ? 'Tentar Diário' : g.bossRush ? 'Recomeçar Maratona' : point ? 'Último ponto' : 'Tentar de novo'}
              </button>
              {home}
            </div>
            <Assistance g={g} />
          </>
        );
      case 'verdict':
        return (
          <>
            <small>ALEX WISE • VEREDITO</small>
            <div className="verdictHead">
              <h2>Caso encerrado!</h2>
              <Stars n={g.stars} />
            </div>
            <blockquote>“{c.verdict}”</blockquote>
            <p className="rewardLine">
              <strong>+{g.earned + 2} novelos</strong>
              {g.stars<3&&<span className="goal"> · Para 3★: {[g.earned<9?'pegue 9 novelos':'',g.wrong!==-1?'acerte de primeira':''].filter(Boolean).join(' e ')}.</span>}
            </p>
            <div className="dialogActions">
              {g.chapter < 6
                ? line('Próximo caso', () => g.enter(g.chapter + 1))
                : line('Final da temporada', () => g.open('credits'))}
              <button
                onClick={() =>
                  void triggerShare({
                    chapter: g.chapter,
                    title: c.title,
                    boss: c.boss,
                    stars: g.stars,
                    maxStars: 3,
                    quote: c.verdict,
                    yarnEarned: g.earned + 2,
                    skin: g.save.skin,
                  })
                }
              >
                <Share2 />
                {shareNote ? 'Salvo!' : 'Card'}
              </button>
              {home}
            </div>
            {shareNote && <p className="hintNote">{shareNote}</p>}
          </>
        );
      case 'surfersPause': {
        const run = g.surfers;
        return (
          <>
            <small>ALEX SURFERS • {run?.map.name.toUpperCase() ?? 'PISTA'}</small>
            <h2>Corrida pausada</h2>
            <div className="dialogActions">
              {line('Continuar', () => g.close())}
              <button
                onClick={() => {
                  const id = run?.mapId ?? 0;
                  g.enterSurfers(id);
                }}
              >
                <RotateCcw />
                Recomeçar
              </button>
            </div>
            <div className="dialogActions">
              <button
                onClick={() => {
                  g.enter(0);
                  g.machineTab = 'surfers';
                  g.open('cases');
                }}
              >
                <Map />
                Trocar mapa
              </button>
              {home}
            </div>
            <div className="pauseFooter">
              <button
                className="qualityBtn"
                aria-label="Qualidade gráfica"
                onClick={() => {
                  g.cycleQuality();
                  g.sfx('switch');
                }}
              >
                <span>Gráficos</span>
                <small>{g.save.quality === 'high' ? 'Alta' : g.save.quality === 'low' ? 'Leve' : 'Auto'}</small>
              </button>
              <MusicToggle g={g} />
              <Volume g={g} />
            </div>
          </>
        );
      }
      case 'surfersOver': {
        const sum = g.surfers?.summary;
        const map = g.surfers?.map ?? SURFERS_MAPS[0];
        const medal = surfersMedal(sum?.distance ?? 0, map.goalDist);
        return (
          <>
            <small>
              ALEX SURFERS • {map.name.toUpperCase()}
              {sum?.newRecord ? ' • NOVO RECORDE!' : ''}
            </small>
            <div className="verdictHead">
              <h2>{sum?.goalReached ? 'Meta batida!' : 'Fim da corrida!'}</h2>
              <Stars n={medal.stars} />
            </div>
            <div className="surfersStats">
              <div>
                <small>PONTOS</small>
                <strong>{(sum?.score ?? 0).toLocaleString('pt-BR')}</strong>
              </div>
              <div>
                <small>DISTÂNCIA</small>
                <strong>{sum?.distance ?? 0} m</strong>
              </div>
              <div>
                <small>BARRICADAS</small>
                <strong>{sum?.smashed ?? 0}</strong>
              </div>
              <div>
                <small>NOVELOS</small>
                <strong>+{sum?.yarn ?? 0} 🧶</strong>
              </div>
            </div>
            <p className="hintNote">
              +{sum?.yarn ?? 0} novelos guardados no Guarda-roupa! Recorde no mapa:{' '}
              {(g.save.surfersBest[map.id] ?? 0).toLocaleString('pt-BR')} pts.
            </p>
            <div className="dialogActions">
              {line('Correr de novo', () => g.enterSurfers(map.id))}
              <button
                onClick={() =>
                  void triggerShare({
                    chapter: -3,
                    title: map.name,
                    stars: medal.stars,
                    maxStars: 3,
                    quote: `Corri ${sum?.distance ?? 0}m em ${map.name} (${map.subtitle}) e destruí ${sum?.smashed ?? 0} barricadas!`,
                    yarnEarned: sum?.yarn ?? 0,
                    skin: g.save.skin,
                    surfersDist: sum?.distance ?? 0,
                    surfersScore: sum?.score ?? 0,
                    surfersSmashed: sum?.smashed ?? 0,
                    surfersMapId: map.id,
                  })
                }
              >
                <Share2 />
                {shareNote ? 'Salvo!' : 'Card'}
              </button>
            </div>
            <div className="dialogActions">
              <button
                onClick={() => {
                  g.enter(0);
                  g.machineTab = 'surfers';
                  g.open('cases');
                }}
              >
                <Map />
                Mapas
              </button>
              {home}
            </div>
            {shareNote && <p className="hintNote">{shareNote}</p>}
          </>
        );
      }
      case 'credits':
        return (
          <>
            <small>GALERA GAMES • TEMPORADA 01</small>
            <h2>Lavamos a roupa suja!</h2>
            <p>
              Seis casos resolvidos, {g.save.stars.reduce((a, b) => a + b, 0)} de 18 estrelas. Alex já pendurou o dossiê
              no varal.
            </p>
            <p>
              Personagem e vozes de G-Studio. Curtiu a sátira? Acompanhe os novos episódios do Alex no YouTube e desafie
              seus amigos no Fliperama!
            </p>
            <div className="dialogActions">
              <button
                className="primary"
                onClick={() =>
                  void triggerShare({
                    chapter: 0,
                    title: 'Lavamos a roupa suja!',
                    stars: g.save.stars.reduce((a, b) => a + b, 0),
                    maxStars: 18,
                    quote: 'Seis casos desmascarados na Temporada 1 de Alex e as Meias-Verdades!',
                    skin: g.save.skin,
                  })
                }
              >
                <Share2 />
                {shareNote ? 'Salvo!' : 'Compartilhar card'}
              </button>
              {home}
            </div>
            {shareNote && <p className="hintNote">{shareNote}</p>}
          </>
        );
    }
  };
  return (
    <div className={g.panel === 'intro' || g.panel === 'verdict' ? 'scrim dialogue' : 'scrim'}>
      <section role="dialog" aria-modal="true" key={g.panel} data-menu>
        {body()}
        <button className="round close" aria-label="Fechar" onClick={() => g.close()}>
          <X />
        </button>
      </section>
    </div>
  );
}
function App({ g, input }: { g: Game; input: Input }) {
  const [, paint] = useReducer((x) => x + 1, 0);
  const [revealVerdict, setRevealVerdict] = useState(false);

  useEffect(() => {
    if (g.panel !== 'verdict') {
      setRevealVerdict(false);
      return;
    }
    const timer = setTimeout(() => {
      setRevealVerdict(true);
      g.speakVerdict();
    }, 850);
    return () => clearTimeout(timer);
  }, [g, g.panel]);

  useEffect(() => {
    let raf = 0,
      last = performance.now(),
      lag = 0,
      display = 0,
      prev = g.panel;
    const frame = (now: number) => {
      const [x, z] = input.sample();
      lag += Math.min(0.1, Math.max(0,(now-last)/1000));
      last = now;
      while (lag >= 1 / 60) {
        g.tick(1 / 60, x, z);
        lag -= 1 / 60;
      }
      const activePlay = g.playing || g.panel === 'surfers';
      music(
        g.save.muted || g.save.musicOff || !activePlay || document.hidden
          ? 'off'
          : g.panel === 'surfers' && g.surfers
            ? g.surfers.map.musicMood
            : chapterMusicMood(g.chapter, Boolean(g.boss), g.arcade),
      );
      if (prev !== g.panel || now - display > (activePlay ? 65 : 120)) {
        paint();
        display = now;
        prev = g.panel;
      }
      raf = requestAnimationFrame(frame);
    };
    window.addEventListener('keydown', input.down);
    window.addEventListener('keyup', input.up);
    const hidden=()=>{if(document.hidden){input.blur();quiet()}}
    document.addEventListener('visibilitychange',hidden)
    window.addEventListener('blur', input.blur);
    window.addEventListener('pointerdown', unlock);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      music('off');
      window.removeEventListener('keydown', input.down);
      window.removeEventListener('keyup', input.up);
      document.removeEventListener('visibilitychange',hidden)
      window.removeEventListener('blur', input.blur);
      window.removeEventListener('pointerdown', unlock);
    };
  }, [g, input]);
  const showingVerdict = g.panel === 'verdict' && revealVerdict;
  const celebrating = g.panel === 'verdict' && !revealVerdict;
  const broadcast = g.panel === 'intro' || showingVerdict;
  const cover = g.panel === 'title' || (g.panel === 'help' && g.back === 'title');
  const inSurfers = Boolean(
    g.surfers && (g.panel === 'surfers' || g.panel === 'surfersPause' || g.panel === 'surfersOver'),
  );
  return (
    <main className={broadcast ? 'home broadcast' : cover ? 'home' : 'field'}>
      {(cover || broadcast) && (
        <div className="sun">
          <i>✦</i>
          <i>✦</i>
          <i>✦</i>
        </div>
      )}
      {inSurfers && g.surfers ? (
        <SurfersStage run={g.surfers} persona={g.role} skin={g.save.skin} quality={g.save.quality} />
      ) : (
        <Stage game={g} revealVerdict={revealVerdict} />
      )}
      {g.panel === 'title' ? (
        <Title g={g} />
      ) : celebrating ? (
        <div className="hud">
          <div className="objective victory">Chefe desmontado!</div>
        </div>
      ) : g.panel === 'surfers' ? (
        <SurfersHud g={g} />
      ) : g.playing ? (
        <Hud g={g} input={input} />
      ) : (
        <Dialog g={g} />
      )}
      {!g.saved && <aside>Sem armazenamento. Progresso salvo apenas nesta sessão.</aside>}
    </main>
  );
}
class Safe extends Component<{ children: ReactNode }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="loading">Não foi possível iniciar o jogo 3D. Ative WebGL 2 e recarregue.</div>
    ) : (
      this.props.children
    );
  }
}
const setBootState = (pct: number, msg: string) => {
  const fill = document.getElementById('boot-fill');
  if (fill) {
    fill.style.animation = 'bootStripe .9s linear infinite';
    fill.style.width = `${pct}%`;
  }
  const sub = document.getElementById('boot-sub');
  if (sub) sub.textContent = msg;
};
setBootState(92, 'Costurando a física 3D…');
R.init()
  .then(() => {
    setBootState(100, 'Tudo pronto!');
    const g = new Game();
    g.applyLaunchQuery(window.location.search);
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      void navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    game.render(
      <Safe>
        <App g={g} input={new Input(g)} />
      </Safe>,
    );
  })
  .catch(() => game.render(<div className="loading">Falha ao carregar a física. Recarregue para tentar de novo.</div>));
