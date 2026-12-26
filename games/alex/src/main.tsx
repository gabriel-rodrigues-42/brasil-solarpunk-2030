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
} from 'lucide-react';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import './style.css';
import { Game, roles, powers, colors, formatRushTime, rushMedal, arcadeMedal, type Role } from './engine';
import { SOCK_SKINS, isSkinUnlocked, totalStars } from './skins';
import { missions } from './briefing';
import { cases } from './cases';
import { Input } from './input';
import { unlock, quiet, music } from './audio';
import { Stage } from './Stage';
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
          <button className="primary" onClick={() => g.enter(g.save.chapter)}>
            <Play fill="currentColor" />
            {g.save.chapter ? g.save.checkpoints[g.save.chapter-1]?'Continuar':'Reabrir caso' : 'Jogar'}
            <ArrowRight />
          </button>
          {g.save.chapter > 0 && (
            <button className="outline" onClick={() => g.enter(0)}>
              <House />
              Lavanderia
            </button>
          )}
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
            {g.bossRush
              ? 'MARATONA • CHEFE ' + g.rushIndex + '/6'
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
function Dialog({ g }: { g: Game }) {
  const c = cases[g.chapter - 1];
  const [album, setAlbum] = useState(0);
  const [shareNote, setShareNote] = useState('');
  useEffect(() => {
    setShareNote('');
  }, [g.panel, g.chapter]);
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
            <div className="pauseFooter">{!g.arcade&&<Assistance g={g}/>}<MusicToggle g={g} /><Volume g={g} /></div>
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
            <small>TEMPORADA 01</small>
            <h2>Escolha um caso</h2>
            {cases.map((v, i) => (
              <button key={v.title} className="case" disabled={i >= g.next} onClick={() => g.enter(i + 1)}>
                <b>0{i + 1}</b>
                <span>{v.title}{g.save.checkpoints[i]&&<small className="continue">Continuar • {g.save.checkpoints[i]?.clues}/3 pistas</small>}</span>
                {i >= g.next ? <Lock /> : <Stars n={g.save.stars[i]} />}
                <ChevronRight />
              </button>
            ))}
            <p>Conclua cada investigação para liberar a seguinte.</p>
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
            {['Golpe mais forte', 'Um ponto de vida', 'Salto mais frequente'].map((s, i) => {
              const n = g.save.upgrades[i],
                cost = n * 4 + 4;
              return (
                <button key={s} disabled={n === 2 || g.save.yarn < cost} onClick={() => g.buy(i)}>
                  {s} · {n}/2 <Disc3 />
                  {n === 2 ? 'Máx.' : cost}
                </button>
              );
            })}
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
        return (
          <>
            <small>FLIPERAMA DA LAVANDERIA</small>
            <h2>{g.panel === 'arcade' ? 'Escolha o desafio!' : g.earned + ' novelos!'}</h2>
            <div className="arcadeModes">
              <div className="modeCard">
                <strong>Corre, Alex! (30 s)</strong>
                <p>Pegue novelos antes do tempo acabar · Recorde: {g.save.best}{medal ? ` (${medal})` : ''}</p>
                {line(g.panel === 'score' ? 'Jogar de novo' : 'Jogar Corre, Alex!', () => g.enter(0, true))}
              </div>
              <div className="modeCard">
                <strong>Maratona dos Chefes (6×)</strong>
                <p>
                  6 chefes em sequência · Upgrades iguais · Melhor: {rushBestText}
                  {rushBestMedal ? ` (${rushBestMedal})` : ''}
                  {!g.save.stars[0] ? ' · Contém spoilers!' : ''}
                </p>
                <button className="primary" onClick={() => g.enterBossRush()}>
                  <Trophy />
                  Iniciar Maratona
                  <ArrowRight />
                </button>
              </div>
            </div>
            {home}
          </>
        );
      }
      case 'rushWin': {
        const medal = rushMedal(g.rushTime);
        const timeText = formatRushTime(g.rushTime);
        return (
          <>
            <small>MARATONA DOS CHEFES • {g.rushNewRecord ? 'NOVO RECORDE!' : 'CONCLUÍDA'}</small>
            <div className="verdictHead">
              <h2>Medalha de {medal.label}!</h2>
              <Stars n={medal.stars} />
            </div>
            <blockquote>“Os seis chefões caíram em sequência em {timeText}! O Brasil inteiro está passado a ferro.”</blockquote>
            <p className="rewardLine">
              <strong>Tempo: {timeText}</strong>
              <span className="goal"> · Ouro ≤ 01:55 · Prata ≤ 02:35</span>
            </p>
            <div className="dialogActions">
              {line('Jogar de novo', () => g.enterBossRush())}
              <button
                onClick={() =>
                  void triggerShare({
                    chapter: -1,
                    title: 'Maratona dos Chefes',
                    stars: medal.stars,
                    maxStars: 3,
                    quote: `Venci todos os 6 chefões em sequência em ${timeText} com medalha de ${medal.label}!`,
                    skin: g.save.skin,
                    rushMedal: medal.label,
                    rushTimeText: timeText,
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
            <small>DESMONTE O ESCUDO DE {c.boss.toUpperCase()}</small>
            <h2>{c.question}</h2>
            {clues(g.chapter - 1)}
            {g.wrong !== -1 && <p role="status">Essa hipótese não fecha. Releia as provas.</p>}
            {c.answers.map((s, i) => (
              <button key={i} disabled={g.wrong === i} onClick={() => g.answer(i, c.correct)}>
                {s}
              </button>
            ))}
          </>
        );
      case 'lost':
        return (
          <>
            <small>{g.bossRush ? 'MARATONA DOS CHEFES • CHEFE ' + g.rushIndex + '/6' : 'ACABARAM OS PONTOS'}</small>
            <h2>Deu um nó!</h2>
            <p>Experimente a torre do Engenheiro. Troque para Wise e reflita os disparos na hora do impacto.</p>
            <div className="dialogActions">
              <button className="primary" onClick={() => (g.bossRush ? g.enterBossRush() : g.enter(g.chapter))}>
                <RotateCcw />
                {g.bossRush ? 'Recomeçar Maratona' : point ? 'Último ponto' : 'Tentar de novo'}
              </button>
              {home}
            </div>
            <Assistance g={g}/>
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
      case 'credits':
        return (
          <>
            <small>GALERA GAMES • TEMPORADA 01</small>
            <h2>Lavamos a roupa suja!</h2>
            <p>
              Seis casos resolvidos, {g.save.stars.reduce((a, b) => a + b, 0)} de 18 estrelas. Alex já pendurou o dossiê
              no varal.
            </p>
            <p>Personagem e vozes sintéticas de G-Studio. Os casos e personagens desta sátira são fictícios.</p>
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
      music(
        g.save.muted || g.save.musicOff || !g.playing || document.hidden
          ? 'off'
          : g.boss
            ? 'boss'
            : g.chapter > 0 || g.arcade
              ? 'action'
              : 'hub',
      );
      if (prev !== g.panel || now - display > (g.playing ? 65 : 120)) {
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
  return (
    <main className={broadcast ? 'home broadcast' : cover ? 'home' : 'field'}>
      {(cover || broadcast) && (
        <div className="sun">
          <i>✦</i>
          <i>✦</i>
          <i>✦</i>
        </div>
      )}
      <Stage game={g} revealVerdict={revealVerdict} />
      {g.panel === 'title' ? (
        <Title g={g} />
      ) : celebrating ? (
        <div className="hud">
          <div className="objective victory">Chefe desmontado!</div>
        </div>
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
    game.render(
      <Safe>
        <App g={g} input={new Input(g)} />
      </Safe>,
    );
  })
  .catch(() => game.render(<div className="loading">Falha ao carregar a física. Recarregue para tentar de novo.</div>));
