import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as T from 'three';
import { jaw } from './audio';
import { Alex, type AlexPersona } from './actors';
import type { SockSkinId } from './skins';
import { World } from './world';
import type { Game } from './engine';
import {
  BeaconsLayer,
  CoinsPool,
  EnemyLayer,
  PlayerAura,
  ShotsPool,
  TurretMesh,
} from './effects/ArenaEntities';
import { HazardsLayer } from './effects/HazardsLayer';
import { ParticlesLayer } from './effects/Particles';
import { ArenaPropsLayer } from './effects/ArenaProps';
import { FloatingCalloutsLayer } from './effects/FloatingCallouts';
import { LaundryTrophies } from './effects/LaundryTrophies';
import { ChapterLighting } from './effects/ChapterLighting';
import { ChapterAtmosphere } from './effects/ChapterAtmosphere';
import { HERO_PLAY_SCALE, clamp, createStageFeedback, type StageFeedback } from './effects/shared';

function computeGameplayFraming(width: number, height: number) {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const portrait = clamp((1.0 - aspect) / 0.52, 0, 1);

  const offX = 7.6 * (1 - portrait) + 2.8 * portrait;
  const offY = 14.2 * (1 - portrait) + 16.4 * portrait;
  const offZ = 16.4 * (1 - portrait) + 15.6 * portrait;

  const fitW = 20.4 * (1 - portrait) + 15.4 * portrait;
  const fitH = 15.0 * (1 - portrait) + 17.6 * portrait;
  const zoom = Math.min(safeW / fitW, safeH / fitH);

  // Projected playable bounds ([-8.4..8.4] x [-6.3..6.3]) along camera right vector
  const rightLen = Math.hypot(offZ, offX);
  const arenaHalfProjected = (8.4 * offZ + 6.3 * offX) / rightLen;
  const visibleHalfW = (safeW / Math.max(1, zoom)) * 0.5;
  const maxPanX = Math.max(0, arenaHalfProjected - visibleHalfW + 0.35);

  const lookY = 0.92 * (1 - portrait) + 0.65 * portrait;
  const lookZ = -0.35 * (1 - portrait) + 0.15 * portrait;

  return { offX, offY, offZ, zoom, maxPanX, lookY, lookZ };
}

const CameraRig = memo(function CameraRig({
  cover,
  game: g,
  feedbackRef,
  enableShadows,
}: {
  cover: boolean;
  game: Game;
  feedbackRef: React.MutableRefObject<StageFeedback>;
  enableShadows: boolean;
}) {
  const { size, camera, gl } = useThree();
  const panXRef = useRef(0);

  useLayoutEffect(() => {
    gl.shadowMap.enabled = enableShadows;
  }, [gl, enableShadows]);

  useLayoutEffect(() => {
    const c = camera as T.OrthographicCamera;
    if (cover) {
      panXRef.current = 0;
      feedbackRef.current.shake = 0;
      feedbackRef.current.zoomPunch = 0;
      c.position.set(0.24, 1.5, 10);
      c.lookAt(0, 1.32, 0);
      c.zoom = Math.min(size.width / 2.18, size.height / 2.18);
      c.updateProjectionMatrix();
      return;
    }

    const f = computeGameplayFraming(size.width, size.height);
    const clampedPan = clamp(g.pos.x * 0.32, -f.maxPanX, f.maxPanX);
    panXRef.current = clampedPan;
    c.position.set(clampedPan + f.offX, f.lookY + f.offY, f.lookZ + f.offZ);
    c.lookAt(clampedPan, f.lookY, f.lookZ);
    c.zoom = f.zoom;
    c.updateProjectionMatrix();
  }, [size.width, size.height, cover, camera, g, feedbackRef]);

  useFrame(({ clock }, rawDt) => {
    if (cover) return;
    const dt = Math.min(rawDt, 0.05);
    const c = camera as T.OrthographicCamera;
    const f = computeGameplayFraming(size.width, size.height);

    // Smoothly track horizontal player movement only when narrow viewport requires panning,
    // strictly clamped to arena perimeter so bounds are never lost.
    const desiredPan = f.maxPanX > 0.01 ? clamp(g.pos.x * 0.32, -f.maxPanX, f.maxPanX) : 0;
    panXRef.current += (desiredPan - panXRef.current) * Math.min(1, dt * 6.5);

    // Subtle decaying impact camera shake & dramatic zoom punch
    const fb = feedbackRef.current;
    let sx = 0;
    let sy = 0;
    if (fb.shake > 0.002) {
      const t = clock.elapsedTime;
      sx = Math.sin(t * 58 + fb.shakeSeed) * fb.shake;
      sy = Math.cos(t * 64 + fb.shakeSeed * 1.3) * fb.shake * 0.55;
      fb.shake = Math.max(0, fb.shake - dt * 1.85);
    } else {
      fb.shake = 0;
    }
    if (fb.zoomPunch > 0.0008) {
      fb.zoomPunch = Math.max(0, fb.zoomPunch - dt * 0.24);
    } else {
      fb.zoomPunch = 0;
    }

    const tx = panXRef.current + sx;
    const ty = f.lookY + sy;
    c.position.set(tx + f.offX, ty + f.offY, f.lookZ + f.offZ);
    c.lookAt(tx, ty, f.lookZ);

    const desiredZoom = f.zoom * (1 + fb.zoomPunch);
    if (Math.abs(c.zoom - desiredZoom) > 0.01) {
      c.zoom += (desiredZoom - c.zoom) * Math.min(1, dt * 14);
      c.updateProjectionMatrix();
    }
  });

  return null;
});

const Hero = memo(function Hero({
  game: g,
  cover,
  persona,
  skin,
}: {
  game: Game;
  cover: boolean;
  persona: AlexPersona;
  skin: SockSkinId;
}) {
  const ref = useRef<T.Group>(null!);
  const [rigState, setRigState] = useState({ moving: false, attack: 0, hurt: false });
  const prevStateRef = useRef(rigState);
  const prevDashRef = useRef(0);
  const landSquashRef = useRef(0);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const o = ref.current;
    const t = clock.elapsedTime;

    if (cover) {
      o.position.set(0, -0.22 + Math.sin(t * 1.6) * 0.032, 0);
      o.rotation.set(0, -0.2 + Math.sin(t * 0.9) * 0.18, 0.07 + Math.sin(t * 1.6) * 0.03);
      o.scale.setScalar(1);
      prevDashRef.current = 0;
      landSquashRef.current = 0;
      if (prevStateRef.current.moving || prevStateRef.current.attack !== 0 || prevStateRef.current.hurt) {
        prevStateRef.current = { moving: false, attack: 0, hurt: false };
        setRigState(prevStateRef.current);
      }
      return;
    }

    // Smooth yaw turn
    const d = g.yaw - o.rotation.y;
    o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 22);
    o.rotation.x = g.dash * 0.14;
    o.rotation.z = 0;

    // Detect jump landing for crisp tactile squash-and-stretch
    if (prevDashRef.current > 0.04 && g.dash <= 0.01) {
      landSquashRef.current = 1;
    }
    prevDashRef.current = g.dash;
    if (landSquashRef.current > 0) {
      landSquashRef.current = Math.max(0, landSquashRef.current - dt * 6.5);
    }

    const squash = landSquashRef.current;
    const jumpArc = Math.sin(g.dash * Math.PI);
    const hopPhase = g.speed > 0.12 && g.dash <= 0.01 ? Math.abs(Math.sin(t * 11.5)) : 0;
    const hopSquash = g.speed > 0.12 && g.dash <= 0.01 ? Math.cos(t * 23) * 0.045 : 0;
    o.position.set(g.pos.x, 0.02 + jumpArc * 1.28 + hopPhase * 0.16, g.pos.z);

    const xz = HERO_PLAY_SCALE * (1 - 0.18 * g.dash + squash * 0.18 - hopSquash);
    const yScale = HERO_PLAY_SCALE * (1 + g.dash * 0.46 - squash * 0.2 + hopSquash * 1.2);
    o.scale.set(xz, yScale, xz);

    // Sync Alex control props only when discrete state meaningfully changes
    const nextMoving = g.speed > 0.1;
    const nextHurt = g.inv > 0.85;
    const nextAttack = g.attack > 0.01 ? Math.round(g.attack * 25) / 25 : 0;
    const prev = prevStateRef.current;
    if (prev.moving !== nextMoving || prev.hurt !== nextHurt || prev.attack !== nextAttack) {
      prevStateRef.current = { moving: nextMoving, attack: nextAttack, hurt: nextHurt };
      setRigState(prevStateRef.current);
    }
  });

  return (
    <group ref={ref}>
      <Alex
        jaw={cover ? jaw : undefined}
        persona={persona}
        skin={skin}
        moving={!cover && rigState.moving}
        attack={cover ? 0 : rigState.attack}
        hurt={!cover && rigState.hurt}
      />
    </group>
  );
});

const Backdrop = memo(function Backdrop({ chapter, time }: { chapter: number; time: number }) {
  return <World chapter={chapter} time={time} />;
});

const GameplayScene = memo(function GameplayScene({
  game: g,
  chapter,
  compact,
  feedbackRef,
}: {
  game: Game;
  chapter: number;
  compact: boolean;
  feedbackRef: React.MutableRefObject<StageFeedback>;
}) {
  return (
    <group name="GameplayScene">
      <PlayerAura game={g} />
      <TurretMesh game={g} />
      <LaundryTrophies game={g} />
      <ArenaPropsLayer game={g} />
      <BeaconsLayer game={g} />
      <CoinsPool game={g} />
      <ShotsPool game={g} />
      <EnemyLayer game={g} />
      <HazardsLayer game={g} chapter={chapter} />
      <ChapterAtmosphere chapter={chapter} compact={compact} />
      <ParticlesLayer game={g} feedbackRef={feedbackRef} />
      <FloatingCalloutsLayer game={g} />
    </group>
  );
});

export function Stage({ game: g, revealVerdict = true }: { game: Game; revealVerdict?: boolean }) {
  const talking = g.panel === 'intro' || (g.panel === 'verdict' && revealVerdict);
  const title = talking || g.panel === 'title' || (g.panel === 'help' && g.back === 'title');
  const persona: AlexPersona = g.panel === 'intro' ? 0 : talking && g.panel === 'verdict' ? 1 : g.role;

  const feedbackRef = useRef<StageFeedback>(createStageFeedback());
  const [compact, setCompact] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 760 : false));

  useEffect(() => {
    const syncViewport = () => {
      setCompact(window.innerWidth <= 760);
    };
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport, { passive: true });
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const highQuality = g.save.quality === 'high' || (g.save.quality === 'auto' && !compact);
  const enableShadows = !title && (highQuality || !compact);

  return (
    <div className={talking ? 'stage cover interview' : title ? 'stage cover' : 'stage'}>
      <Canvas
        shadows
        orthographic
        dpr={highQuality ? [1, 2] : [1, 1.35]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: T.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        camera={{ position: [7.6, 14.2, 16.4], near: 0.05, far: 95 }}
      >
        <CameraRig cover={title} game={g} feedbackRef={feedbackRef} enableShadows={enableShadows} />
        <ChapterLighting chapter={g.chapter} cover={title} enableShadows={enableShadows} highQuality={highQuality} />
        {!title && (
          <>
            <Backdrop chapter={g.chapter} time={0} />
            <GameplayScene game={g} chapter={g.chapter} compact={compact} feedbackRef={feedbackRef} />
          </>
        )}
        <Hero game={g} cover={title} persona={persona} skin={g.save.skin} />
      </Canvas>
    </div>
  );
}
