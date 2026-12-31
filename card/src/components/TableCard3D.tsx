import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCardBackTexture, getCardFrontTexture } from '../utils/cardTexture';
import {
  CARD_HEIGHT,
  CARD_THICKNESS,
  CARD_WIDTH,
  getRoundedCardGeometry,
  getRoundedRimGeometry,
} from '../utils/cardGeometry3D';

export interface TableCard3DProps {
  defId?: string;
  customFrontTexture?: THREE.Texture;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  atk?: number;
  hp?: number;
  baseAtk?: number;
  baseHp?: number;
  frozen?: boolean;
  cannotBlock?: boolean;
  ready?: boolean;
  selected?: boolean;
  isValidTarget?: boolean;
  isDimmed?: boolean;
  isFieldCard?: boolean;
  faceDown?: boolean;
  interactive?: boolean;
  lungeData?: { dx: number; dz: number; ts: number } | null;
  spawnFrom?: [number, number] | null;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onRightClick?: (e: ThreeEvent<MouseEvent>) => void;
}

export const TableCard3D: React.FC<TableCard3DProps> = ({
  defId,
  customFrontTexture,
  position,
  rotationY = 0,
  scale = 1,
  atk,
  hp,
  baseAtk,
  baseHp,
  frozen = false,
  cannotBlock = false,
  ready = false,
  selected = false,
  isValidTarget = false,
  isDimmed = false,
  isFieldCard: _isFieldCard = false,
  faceDown = false,
  interactive = true,
  lungeData = null,
  spawnFrom = null,
  onPointerDown,
  onClick,
  onRightClick,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const rimRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const tiltRef = useRef({ x: 0, z: 0 });
  const glideTimer = useRef(0);
  const spawnTimer = useRef(0);
  const lungeTimer = useRef(0);
  const lastLungeTsRef = useRef(0);
  const activeLungeDirRef = useRef<[number, number]>([0, 0]);
  const spawnOriginRef = useRef<[number, number] | null>(spawnFrom);
  const initializedRef = useRef(false);

  // Set initial position/scale once and trigger 2-phase glide-then-drop or standard drop-in
  useEffect(() => {
    if (groupRef.current && !initializedRef.current) {
      initializedRef.current = true;
      if (spawnOriginRef.current) {
        groupRef.current.position.set(
          spawnOriginRef.current[0],
          position[1] + 0.56,
          spawnOriginRef.current[1]
        );
        groupRef.current.scale.setScalar(scale * 1.08);
        groupRef.current.rotation.set(0.14, rotationY, faceDown ? Math.PI : 0);
        glideTimer.current = 1;
        spawnTimer.current = 1;
      } else {
        groupRef.current.position.set(position[0], position[1] + 0.65, position[2]);
        groupRef.current.scale.setScalar(scale * 1.12);
        groupRef.current.rotation.set(-0.24, rotationY, faceDown ? Math.PI : 0);
        spawnTimer.current = 1;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lungeData && lungeData.ts !== lastLungeTsRef.current) {
      lastLungeTsRef.current = lungeData.ts;
      activeLungeDirRef.current = [lungeData.dx, lungeData.dz];
      lungeTimer.current = 1;
    }
  }, [lungeData]);

  useEffect(() => {
    if (!interactive) return;
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, interactive]);

  const geometry = useMemo(() => getRoundedCardGeometry(), []);
  const rimGeometry = useMemo(() => getRoundedRimGeometry(CARD_WIDTH, CARD_HEIGHT, 0.04), []);

  const frontTexture = useMemo(() => {
    if (customFrontTexture) return customFrontTexture;
    if (!defId) return getCardBackTexture();
    return getCardFrontTexture({ defId, atk, hp, baseAtk, baseHp, frozen, cannotBlock });
  }, [customFrontTexture, defId, atk, hp, baseAtk, baseHp, frozen, cannotBlock]);

  const backTexture = useMemo(() => getCardBackTexture(), []);

  const materials = useMemo(() => {
    const dimColor = isDimmed ? new THREE.Color('#64748b') : new THREE.Color('#ffffff');
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.45,
      metalness: 0.2,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTexture,
      color: dimColor,
      roughness: 0.62,
      metalness: 0.02,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: backTexture,
      color: dimColor,
      roughness: 0.58,
      metalness: 0.04,
    });
    return [edgeMat, frontMat, backMat];
  }, [frontTexture, backTexture, isDimmed]);

  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose());
    };
  }, [materials]);

  const rimColor = selected || isValidTarget ? '#fbbf24' : ready ? '#34d399' : null;

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const dt = Math.min(delta, 0.05);

    // Phase 1: Horizontal glide to slot while elevated, then Phase 2: Drop down onto the table
    if (glideTimer.current > 0) {
      glideTimer.current = Math.max(0, glideTimer.current - dt * 5.5);
    } else if (spawnTimer.current > 0) {
      spawnTimer.current = Math.max(0, spawnTimer.current - dt * 4.2);
    }
    const dropEase = spawnTimer.current * spawnTimer.current;

    // Lunge animation
    let lungeX = 0;
    let lungeZ = 0;
    let lungeLift = 0;
    if (lungeTimer.current > 0) {
      lungeTimer.current = Math.max(0, lungeTimer.current - dt * 3.2);
      const wave = Math.sin(lungeTimer.current * Math.PI);
      const [dx, dz] = activeLungeDirRef.current;
      lungeX = dx * wave * 0.48;
      lungeZ = dz * wave * 0.48;
      lungeLift = wave * 0.22;
    }

    const baseLift = CARD_THICKNESS / 2 + 0.004;
    const hoverLift = interactive && hovered ? 0.16 : 0;
    const selectLift = selected || isValidTarget ? 0.14 : ready ? 0.03 : 0;
    const dropLift = glideTimer.current > 0 ? 0.56 : dropEase * 0.56;

    const targetY = position[1] + baseLift + hoverLift + selectLift + dropLift + lungeLift;
    const targetX = position[0] + lungeX;
    const targetZ = position[2] + lungeZ;

    const targetScale =
      scale *
      (1 +
        (interactive && hovered ? 0.06 : 0) +
        (selected || isValidTarget ? 0.04 : 0) +
        (glideTimer.current > 0 ? 0.06 : dropEase * 0.1));

    const posSpeed = glideTimer.current > 0 ? 18 : 14;
    g.position.x = THREE.MathUtils.lerp(g.position.x, targetX, dt * posSpeed);
    g.position.y = THREE.MathUtils.lerp(g.position.y, targetY, dt * 15);
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, dt * posSpeed);

    const nextS = THREE.MathUtils.lerp(g.scale.x, targetScale, dt * 14);
    g.scale.setScalar(nextS);

    // Rotation: flip if faceDown, plus hover/drop tilt
    const targetFlipZ = faceDown ? Math.PI : 0;
    const targetTiltX =
      (interactive && hovered ? tiltRef.current.x : 0) -
      (glideTimer.current > 0 ? -0.14 : dropEase * 0.22);
    const targetTiltZ = targetFlipZ + (interactive && hovered ? tiltRef.current.z : 0);

    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, rotationY, dt * 12);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, targetTiltX, dt * 12);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, targetTiltZ, dt * 12);

    // Pulse rim opacity
    if (rimRef.current && rimColor) {
      const mat = rimRef.current.material as THREE.MeshBasicMaterial;
      const pulse = 0.55 + 0.35 * Math.sin(state.clock.elapsedTime * 5);
      mat.opacity = selected || isValidTarget ? 0.92 : pulse;
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || !groupRef.current) return;
    const localPt = groupRef.current.worldToLocal(e.point.clone());
    // Subtle 3D tilt away from pointer on the card surface
    tiltRef.current.x = THREE.MathUtils.clamp((localPt.z / (CARD_HEIGHT / 2)) * 0.18, -0.2, 0.2);
    tiltRef.current.z = THREE.MathUtils.clamp((-localPt.x / (CARD_WIDTH / 2)) * 0.18, -0.2, 0.2);
  };

  return (
    <group ref={groupRef}>
      <mesh
        geometry={geometry}
        material={materials}
        castShadow
        receiveShadow
        onPointerDown={(e) => {
          if (!interactive || e.button !== 0) return;
          e.stopPropagation();
          e.nativeEvent.stopPropagation();
          onPointerDown?.(e);
        }}
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerMove={handlePointerMove}
        onPointerOut={() => {
          if (!interactive) return;
          setHovered(false);
          tiltRef.current = { x: 0, z: 0 };
        }}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          e.nativeEvent.stopPropagation();
          onClick?.(e);
        }}
        onContextMenu={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          onRightClick?.(e);
        }}
      />

      {rimColor && (
        <mesh ref={rimRef} geometry={rimGeometry} position={[0, -CARD_THICKNESS / 2 + 0.003, 0]}>
          <meshBasicMaterial
            color={rimColor}
            transparent
            opacity={0.75}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};
