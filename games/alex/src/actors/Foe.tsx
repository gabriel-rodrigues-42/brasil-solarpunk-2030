import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { createFoeRig, type FoeKind, type FoeRig } from './foeRigs';

export type { FoeKind };

export interface FoeProps {
  chapter: number;
  kind: FoeKind;
  hurt: boolean;
  windup: boolean;
}

export function Foe({ chapter, kind, hurt, windup }: FoeProps) {
  const hostRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<FoeRig | null>(null);
  const combatRef = useRef({ hurt, windup });

  combatRef.current.hurt = hurt;
  combatRef.current.windup = windup;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const rig = createFoeRig(chapter, kind);
    rigRef.current = rig;
    host.add(rig.root);

    return () => {
      host.remove(rig.root);
      rig.dispose();
      if (rigRef.current === rig) {
        rigRef.current = null;
      }
    };
  }, [chapter, kind]);

  useFrame((_state, delta) => {
    rigRef.current?.update(delta, combatRef.current.hurt, combatRef.current.windup);
  });

  return <group ref={hostRef} name={`FoeActor_${kind}_ch${chapter}`} />;
}
