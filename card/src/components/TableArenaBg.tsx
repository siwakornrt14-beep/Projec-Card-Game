import React, { useEffect, useMemo, useState } from 'react';
import { Canvas, ThreeEvent, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { BoardUnit, CardDefinition, CardType, GameState } from '../types/game';
import {
  ArrowSnapTarget,
  AttackLungeEvent,
  DropTargetResult,
  PendingUnitPlay,
  TableBoard3D,
} from './TableBoard3D';

const TABLE_FOV = 42;

interface TableBoundsInfo {
  surfaceY: number;
  width: number;
  depth: number;
}

interface CameraRigProps {
  bounds: TableBoundsInfo;
}

const CameraRig: React.FC<CameraRigProps> = ({ bounds }) => {
  const { camera, size } = useThree();
  useEffect(() => {
    const halfFovRad = THREE.MathUtils.degToRad(TABLE_FOV / 2);
    const tanHalfFov = Math.tan(halfFovRad);
    const aspect = size.width / Math.max(1, size.height);

    const distForWidth = bounds.width / 2 / (tanHalfFov * aspect);
    const distForHeight = bounds.depth / 2 / tanHalfFov;
    const dist = Math.max(distForWidth, distForHeight);

    camera.position.set(0, bounds.surfaceY + dist, 0.01);
    camera.lookAt(0, bounds.surfaceY, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, bounds.surfaceY, bounds.width, bounds.depth]);
  return null;
};

interface ArenaModelProps {
  onBoundsReady?: (bounds: TableBoundsInfo) => void;
}

const ArenaModel: React.FC<ArenaModelProps> = ({ onBoundsReady }) => {
  const { scene } = useGLTF('/Model/table_arena.glb');

  const { normalized, bounds } = useMemo(() => {
    const clone = scene.clone();
    clone.updateMatrixWorld(true);

    let rawTablecloth: THREE.Object3D | null = null;
    let rawTable: THREE.Object3D | null = null;

    clone.traverse((obj) => {
      if (/Chair|Carpet/i.test(obj.name)) {
        obj.visible = false;
      }
      if ((obj as THREE.Mesh).isMesh) {
        if (obj.name.includes('Tablecloth')) {
          rawTablecloth = obj;
        } else if (obj.name.includes('Table_Table')) {
          rawTable = obj;
        }
      }
    });

    // Scale based on the dining table itself (not surrounding chairs/props)
    const tableRef = rawTable || clone;
    const rawTableBox = new THREE.Box3().setFromObject(tableRef);
    const rawTableSize = new THREE.Vector3();
    const rawTableCenter = new THREE.Vector3();
    rawTableBox.getSize(rawTableSize);
    rawTableBox.getCenter(rawTableCenter);

    const scale = 10 / (Math.max(rawTableSize.x, rawTableSize.z) || 1);
    clone.scale.setScalar(scale);

    // Center X and Z specifically on the tablecloth so the tablecloth sits dead-center on screen
    const tcRef = rawTablecloth || tableRef;
    const rawTcBox = new THREE.Box3().setFromObject(tcRef);
    const rawTcCenter = new THREE.Vector3();
    rawTcBox.getCenter(rawTcCenter);

    clone.position.set(
      -rawTcCenter.x * scale,
      -rawTableCenter.y * scale,
      -rawTcCenter.z * scale
    );
    clone.updateMatrixWorld(true);

    let shadowLightCount = 0;
    let tableclothObj: THREE.Object3D | null = null;
    let tableObj: THREE.Object3D | null = null;

    clone.traverse((obj) => {
      const isMesh = (obj as THREE.Mesh).isMesh;
      const isLight = (obj as THREE.Light).isLight;

      if (isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.name.includes('Tablecloth')) {
          tableclothObj = obj;
        } else if (obj.name.includes('Table_Table')) {
          tableObj = obj;
        }
      }
      if (isLight) {
        const light = obj as THREE.PointLight | THREE.SpotLight | THREE.DirectionalLight;
        if (light.intensity > 5) {
          light.intensity = 1.05;
        }
        if ((light as THREE.PointLight).isPointLight) {
          (light as THREE.PointLight).distance = 1.75;
          (light as THREE.PointLight).decay = 2;
        }
        // Limit shadow-casting lights to 1 to prevent heavy multi-pass cubemap lag
        if (shadowLightCount < 1) {
          light.castShadow = true;
          if (light.shadow) {
            light.shadow.bias = -0.001;
            light.shadow.mapSize.set(512, 512);
          }
          shadowLightCount++;
        } else {
          light.castShadow = false;
        }
      }
    });

    const targetSurface = tableclothObj || tableObj;
    let computedSurfaceY = 0.35;
    if (targetSurface) {
      const surfaceBox = new THREE.Box3().setFromObject(targetSurface);
      computedSurfaceY = surfaceBox.max.y + 0.005;
    }

    let computedWidth = 10;
    let computedDepth = 5.5;
    if (tableObj) {
      const finalTableBox = new THREE.Box3().setFromObject(tableObj);
      const finalTableSize = new THREE.Vector3();
      finalTableBox.getSize(finalTableSize);
      computedWidth = finalTableSize.x;
      computedDepth = finalTableSize.z;
    }

    return {
      normalized: clone,
      bounds: {
        surfaceY: computedSurfaceY,
        width: computedWidth,
        depth: computedDepth,
      },
    };
  }, [scene]);

  useEffect(() => {
    onBoundsReady?.(bounds);
  }, [bounds, onBoundsReady]);

  return <primitive object={normalized} />;
};

useGLTF.preload('/Model/table_arena.glb');

export interface TableArenaBgProps {
  gameState?: GameState | null;
  myIndex?: 0 | 1 | null;
  targeting?: {
    defId: string;
    selectedIds: string[];
  } | null;
  attackDrag?: {
    attacker: BoardUnit;
    x: number;
    y: number;
    snappedTarget: ArrowSnapTarget | null;
  } | null;
  targetingSnappedTarget?: ArrowSnapTarget | null;
  dragState?: {
    x: number;
    y: number;
    cardType: CardType;
  } | null;
  pendingUnitPlay?: PendingUnitPlay | null;
  lungeEvent?: AttackLungeEvent | null;
  onSelectTargetUnit?: (unit: BoardUnit, isEnemy: boolean) => void;
  onStartAttackDrag?: (unit: BoardUnit, screenX: number, screenY: number, e: ThreeEvent<PointerEvent>) => void;
  onInspectCard?: (def: CardDefinition) => void;
  onRegisterDropResolver?: (resolver: (clientX: number, clientY: number) => DropTargetResult) => void;
  onRegisterArrowTargetResolver?: (
    resolver: (
      clientX: number,
      clientY: number,
      mode: 'attack' | 'enemy_unit' | 'ally_unit',
      attacker?: BoardUnit
    ) => ArrowSnapTarget | null
  ) => void;
  onCanvasBackgroundClick?: () => void;
}

export const TableArenaBg: React.FC<TableArenaBgProps> = ({
  gameState,
  myIndex,
  targeting = null,
  attackDrag = null,
  targetingSnappedTarget = null,
  dragState = null,
  pendingUnitPlay = null,
  lungeEvent = null,
  onSelectTargetUnit,
  onStartAttackDrag,
  onInspectCard,
  onRegisterDropResolver,
  onRegisterArrowTargetResolver,
  onCanvasBackgroundClick,
}) => {
  const [tableBounds, setTableBounds] = useState<TableBoundsInfo>({
    surfaceY: 0.35,
    width: 10,
    depth: 5.5,
  });

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-auto"
      onContextMenu={(e) => {
        if (targeting) {
          e.preventDefault();
          onCanvasBackgroundClick?.();
        }
      }}
    >
      <Canvas
        frameloop={gameState ? 'always' : 'demand'}
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        camera={{ position: [0, 8.0, 0.01], fov: TABLE_FOV, near: 0.1, far: 100 }}
        onPointerMissed={() => onCanvasBackgroundClick?.()}
        style={{ width: '100%', height: '100%' }}
      >
        <color attach="background" args={['#000000']} />
        <CameraRig bounds={tableBounds} />
        <ambientLight intensity={0.78} color="#ffffff" />
        <directionalLight
          position={[1.8, 7.5, 2.2]}
          intensity={0.95}
          color="#ffffff"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0005}
          shadow-camera-near={1}
          shadow-camera-far={16}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <ArenaModel onBoundsReady={setTableBounds} />

        {gameState && myIndex !== null && myIndex !== undefined && (
          <TableBoard3D
            gameState={gameState}
            myIndex={myIndex}
            tableSurfaceY={tableBounds.surfaceY}
            targeting={targeting}
            attackDrag={attackDrag}
            targetingSnappedTarget={targetingSnappedTarget}
            dragState={dragState}
            pendingUnitPlay={pendingUnitPlay}
            lungeEvent={lungeEvent}
            onSelectTargetUnit={onSelectTargetUnit ?? (() => {})}
            onStartAttackDrag={onStartAttackDrag ?? (() => {})}
            onInspectCard={onInspectCard ?? (() => {})}
            onRegisterDropResolver={onRegisterDropResolver}
            onRegisterArrowTargetResolver={onRegisterArrowTargetResolver}
          />
        )}
      </Canvas>
    </div>
  );
};
