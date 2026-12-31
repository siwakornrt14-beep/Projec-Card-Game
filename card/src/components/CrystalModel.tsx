import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bounds, Center, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Shield } from 'lucide-react';

interface PotionMeshProps {
  isActiveTurn: boolean;
}

const PotionMesh: React.FC<PotionMeshProps> = ({ isActiveTurn }) => {
  const { scene } = useGLTF('/Model/stylized_red_potion.glb');
  const clonedScene = useMemo(() => scene.clone(), [scene]);
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (isActiveTurn && groupRef.current) {
      groupRef.current.rotation.y += delta * 1.4;
    }
  });

  return (
    <group ref={groupRef}>
      <Center>
        <primitive object={clonedScene} />
      </Center>
    </group>
  );
};

useGLTF.preload('/Model/stylized_red_potion.glb');

interface CrystalModelProps {
  hp: number;
  maxHp: number;
  variant: 'ally' | 'enemy';
  name: string;
  isActiveTurn: boolean;
  barrierActive?: boolean;
  canDirectAttack?: boolean;
  onClick?: () => void;
}

export const CrystalModel: React.FC<CrystalModelProps> = ({
  hp,
  variant,
  name,
  isActiveTurn,
  barrierActive,
  canDirectAttack,
  onClick,
}) => {
  const isEnemy = variant === 'enemy';
  const textClass = isEnemy ? 'text-rose-400' : 'text-sky-400';

  return (
    <div
      onClick={canDirectAttack ? onClick : undefined}
      title={`${name} (HP: ${hp})`}
      className={`flex items-center gap-2 p-1 rounded-xl transition ${
        canDirectAttack ? 'cursor-pointer ring-2 ring-rose-400 animate-pulse' : ''
      }`}
    >
      <div className="relative w-20 h-20 sm:w-24 sm:h-24">
        <Canvas
          gl={{ alpha: true }}
          camera={{ position: [1.5, 4.0, 0.3], fov: 35 }}
          style={{ width: '100%', height: '100%', pointerEvents: 'none', background: 'transparent' }}
        >
          <ambientLight intensity={1.8} />
          <hemisphereLight args={['#ffffff', '#334155', 1.4]} />
          <directionalLight position={[4, 8, 4]} intensity={2.4} />
          <directionalLight position={[-4, 5, -4]} intensity={1.2} />
          <pointLight position={[2, 3, 2]} intensity={1.5} />
          <Bounds fit clip observe margin={0.95}>
            <PotionMesh isActiveTurn={isActiveTurn} />
          </Bounds>
        </Canvas>
        {barrierActive && (
          <div className="absolute top-0 right-0 p-1 rounded-full bg-sky-900/90 text-sky-300 shadow">
            <Shield className="w-3.5 h-3.5" />
          </div>
        )}
      </div>

      <div className="flex flex-col">
        <span className="text-[11px] text-slate-300 font-medium truncate max-w-[85px] drop-shadow">{name}</span>
        <span className={`text-2xl sm:text-3xl font-display font-extrabold leading-none drop-shadow ${textClass}`}>
          {hp}
        </span>
      </div>
    </div>
  );
};
