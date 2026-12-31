import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { AbilityEffectEvent, AbilityEffectKind, AbilityEffectTarget } from '../types/game';
import {
  ALLY_AVATAR_XZ,
  ALLY_ROW_Z,
  FIELD_POS_XZ,
  OPP_AVATAR_XZ,
  OPP_ROW_Z,
  SLOT_X,
} from '../utils/cardGeometry3D';

interface EffectVisualConfig {
  modelUrl: string;
  particleUrl: string;
  color: string;
  modelScale: number;
  motion: 'fly' | 'strike' | 'rise' | 'burst';
}

const EFFECT_CONFIGS: Record<AbilityEffectKind, EffectVisualConfig> = {
  projectile: {
    modelUrl: '/effects3d/models/missile.glb',
    particleUrl: '/effects3d/particles/flare_01.png',
    color: '#fb7185',
    modelScale: 0.42,
    motion: 'fly',
  },
  aoe_blast: {
    modelUrl: '/effects3d/models/bomb.glb',
    particleUrl: '/effects3d/particles/scorch_02.png',
    color: '#f97316',
    modelScale: 0.52,
    motion: 'burst',
  },
  frost: {
    modelUrl: '/effects3d/models/ice-crystal.glb',
    particleUrl: '/effects3d/particles/star_04.png',
    color: '#38bdf8',
    modelScale: 0.36,
    motion: 'rise',
  },
  destroy: {
    modelUrl: '/effects3d/models/sword.glb',
    particleUrl: '/effects3d/particles/slash_01.png',
    color: '#f43f5e',
    modelScale: 0.58,
    motion: 'strike',
  },
  barrier: {
    modelUrl: '/effects3d/models/shield.glb',
    particleUrl: '/effects3d/particles/circle_05.png',
    color: '#38bdf8',
    modelScale: 0.55,
    motion: 'rise',
  },
  heal: {
    modelUrl: '/effects3d/models/heart.glb',
    particleUrl: '/effects3d/particles/star_06.png',
    color: '#34d399',
    modelScale: 0.46,
    motion: 'rise',
  },
  buff: {
    modelUrl: '/effects3d/models/star.glb',
    particleUrl: '/effects3d/particles/magic_04.png',
    color: '#fbbf24',
    modelScale: 0.44,
    motion: 'rise',
  },
  debuff: {
    modelUrl: '/effects3d/models/shield.glb',
    particleUrl: '/effects3d/particles/twirl_02.png',
    color: '#a855f7',
    modelScale: 0.42,
    motion: 'strike',
  },
  arcane: {
    modelUrl: '/effects3d/models/jewel.glb',
    particleUrl: '/effects3d/particles/magic_05.png',
    color: '#818cf8',
    modelScale: 0.45,
    motion: 'rise',
  },
  field: {
    modelUrl: '/effects3d/models/jewel.glb',
    particleUrl: '/effects3d/particles/magic_04.png',
    color: '#2dd4bf',
    modelScale: 0.54,
    motion: 'burst',
  },
};

Object.values(EFFECT_CONFIGS).forEach((cfg) => {
  useGLTF.preload(cfg.modelUrl);
});

const particleLoader = new THREE.TextureLoader();
const particleCache = new Map<string, THREE.Texture>();

function getParticleTexture(url: string): THREE.Texture {
  const existing = particleCache.get(url);
  if (existing) return existing;
  const tex = particleLoader.load(url);
  particleCache.set(url, tex);
  return tex;
}

function resolveTargetXZ(target: AbilityEffectTarget, myIndex: 0 | 1): [number, number] {
  if (target.zone === 'field') {
    return FIELD_POS_XZ;
  }
  const isMe = target.playerIndex === myIndex;
  if (target.zone === 'avatar') {
    return isMe ? ALLY_AVATAR_XZ : OPP_AVATAR_XZ;
  }
  const slot = Math.min(2, Math.max(0, target.slotIndex ?? 1));
  return [SLOT_X[slot], isMe ? ALLY_ROW_Z : OPP_ROW_Z];
}

interface ActiveInstance {
  key: string;
  kind: AbilityEffectKind;
  fromXZ: [number, number];
  toXZ: [number, number];
  duration: number;
}

const SingleEffect3D: React.FC<{
  item: ActiveInstance;
  tableSurfaceY: number;
  onDone: (key: string) => void;
}> = ({ item, tableSurfaceY, onDone }) => {
  const cfg = EFFECT_CONFIGS[item.kind];
  const { scene } = useGLTF(cfg.modelUrl);
  const clonedScene = useMemo(() => scene.clone(), [scene]);
  const particleTex = useMemo(() => getParticleTexture(cfg.particleUrl), [cfg.particleUrl]);

  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const elapsedRef = useRef(0);
  const finishedRef = useRef(false);

  useFrame((_, delta) => {
    if (finishedRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = Math.min(1, elapsedRef.current / item.duration);

    if (t >= 1) {
      finishedRef.current = true;
      onDone(item.key);
      return;
    }

    const [fx, fz] = item.fromXZ;
    const [tx, tz] = item.toXZ;

    if (groupRef.current) {
      if (cfg.motion === 'fly') {
        const flyT = Math.min(1, t / 0.65);
        const ease = 1 - (1 - flyT) * (1 - flyT);
        const px = THREE.MathUtils.lerp(fx, tx, ease);
        const pz = THREE.MathUtils.lerp(fz, tz, ease);
        const arcY = Math.sin(flyT * Math.PI) * 0.95;
        groupRef.current.position.set(px, tableSurfaceY + 0.35 + arcY, pz);
      } else {
        groupRef.current.position.set(tx, tableSurfaceY + 0.25, tz);
      }
    }

    if (modelRef.current) {
      const fadeOut = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
      const popIn = t < 0.18 ? t / 0.18 : 1;
      const s = cfg.modelScale * popIn * fadeOut;

      if (cfg.motion === 'strike') {
        const strikeY = t < 0.35 ? THREE.MathUtils.lerp(1.4, 0.15, t / 0.35) : 0.15;
        modelRef.current.position.y = strikeY;
        modelRef.current.rotation.set(Math.PI * 0.72, t * 4, 0);
      } else if (cfg.motion === 'rise') {
        modelRef.current.position.y = t * 0.75;
        modelRef.current.rotation.y = t * Math.PI * 2.2;
      } else if (cfg.motion === 'burst') {
        const pulse = 1 + Math.sin(t * Math.PI) * 0.45;
        modelRef.current.position.y = Math.sin(t * Math.PI) * 0.45;
        modelRef.current.rotation.y = t * Math.PI * 2;
        modelRef.current.scale.setScalar(s * pulse);
        return;
      } else {
        modelRef.current.rotation.y = t * Math.PI * 4;
      }
      modelRef.current.scale.setScalar(Math.max(0.001, s));
    }

    if (ringRef.current && ringMatRef.current) {
      const burstStart = cfg.motion === 'fly' ? 0.58 : 0.0;
      const localT = t < burstStart ? 0 : (t - burstStart) / (1 - burstStart);
      const scale = 0.7 + localT * 1.45;
      ringRef.current.scale.setScalar(scale);
      ringRef.current.rotation.z += delta * 2.5;
      ringMatRef.current.opacity = localT > 0 ? Math.max(0, (1 - localT) * 0.92) : 0;
    }
  });

  return (
    <group ref={groupRef} position={[item.toXZ[0], tableSurfaceY + 0.25, item.toXZ[1]]}>
      <group ref={modelRef} scale={cfg.modelScale}>
        <primitive object={clonedScene} />
      </group>

      <mesh
        ref={ringRef}
        position={[0, 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[1.6, 1.6]} />
        <meshBasicMaterial
          ref={ringMatRef}
          map={particleTex}
          color={cfg.color}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

export interface BoardEffects3DProps {
  effects?: AbilityEffectEvent[];
  myIndex: 0 | 1;
  tableSurfaceY: number;
}

export const BoardEffects3D: React.FC<BoardEffects3DProps> = ({
  effects,
  myIndex,
  tableSurfaceY,
}) => {
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [active, setActive] = useState<ActiveInstance[]>([]);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (effects) {
        for (const ev of effects) {
          seenIdsRef.current.add(ev.id);
        }
      }
      return;
    }

    if (!effects || effects.length === 0) return;

    const added: ActiveInstance[] = [];
    for (const ev of effects) {
      if (seenIdsRef.current.has(ev.id)) continue;
      seenIdsRef.current.add(ev.id);

      const fromXZ: [number, number] = ev.source
        ? resolveTargetXZ(ev.source, myIndex)
        : ev.playerIndex === myIndex
          ? ALLY_AVATAR_XZ
          : OPP_AVATAR_XZ;

      const targets = ev.targets.length > 0 ? ev.targets : [{ zone: 'avatar', playerIndex: ev.playerIndex } as AbilityEffectTarget];
      targets.forEach((tgt, idx) => {
        added.push({
          key: `${ev.id}-${idx}`,
          kind: ev.kind,
          fromXZ,
          toXZ: resolveTargetXZ(tgt, myIndex),
          duration: ev.kind === 'projectile' ? 0.95 : 1.15,
        });
      });
    }

    if (added.length > 0) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) {
          setActive((prev) => [...prev, ...added]);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [effects, myIndex]);

  const handleDone = (key: string) => {
    setActive((prev) => prev.filter((item) => item.key !== key));
  };

  return (
    <group>
      {active.map((item) => (
        <SingleEffect3D
          key={item.key}
          item={item}
          tableSurfaceY={tableSurfaceY}
          onDone={handleDone}
        />
      ))}
    </group>
  );
};
