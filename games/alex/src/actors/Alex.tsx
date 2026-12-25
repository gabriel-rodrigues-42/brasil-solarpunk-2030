import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { AlexGameRig, type AlexControlState, type AlexPersona } from './alexRig';
import type { SockSkinId } from '../skins';

export type { AlexPersona };

export interface AlexProps {
  persona: AlexPersona;
  skin?: SockSkinId;
  moving: boolean;
  attack: number;
  hurt: boolean;
  jaw?: () => number;
}

export function Alex({ persona, skin = 0, moving, attack, hurt, jaw }: AlexProps) {
  const hostRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<AlexGameRig | null>(null);
  const stateRef = useRef<AlexControlState>({ persona, skin, moving, attack, hurt });

  stateRef.current.persona = persona;
  stateRef.current.skin = skin;
  stateRef.current.moving = moving;
  stateRef.current.attack = attack;
  stateRef.current.hurt = hurt;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const rig = new AlexGameRig(stateRef.current.persona);
    rigRef.current = rig;
    host.add(rig.root);

    return () => {
      host.remove(rig.root);
      rig.dispose();
      if (rigRef.current === rig) {
        rigRef.current = null;
      }
    };
  }, []);

  useFrame((_state, delta) => {
    stateRef.current.speech = jaw?.() ?? 0;
    rigRef.current?.update(delta, stateRef.current);
  });

  return <group ref={hostRef} name="AlexActor" />;
}
