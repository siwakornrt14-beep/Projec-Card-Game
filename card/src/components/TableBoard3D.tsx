import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { CARDS } from '../data/cards';
import { BoardUnit, CardDefinition, CardType, GameState } from '../types/game';
import { getCardBackTexture, getPlayerAvatarTexture } from '../utils/cardTexture';
import { canUnitDirectAttack, getEffectiveUnit } from '../utils/gameRules';
import {
  ALLY_AVATAR_XZ,
  ALLY_DECK_XZ,
  ALLY_ROW_Z,
  ArrowSnapTarget,
  ArrowTargetMode,
  AttackLungeEvent,
  CARD_HEIGHT,
  CARD_RADIUS,
  CARD_THICKNESS,
  CARD_WIDTH,
  DropTargetResult,
  FIELD_POS_XZ,
  OPP_AVATAR_XZ,
  OPP_DECK_XZ,
  OPP_ROW_Z,
  PendingUnitPlay,
  SLOT_X,
  createRoundedPlaneGeometry,
  getRoundedCardGeometry,
  getRoundedRimGeometry,
} from '../utils/cardGeometry3D';
import { TableCard3D } from './TableCard3D';
import { BoardEffects3D } from './BoardEffects3D';

export type {
  ArrowSnapTarget,
  ArrowTargetMode,
  AttackLungeEvent,
  DropTargetResult,
  PendingUnitPlay,
};

export interface TableBoard3DProps {
  gameState: GameState;
  myIndex: 0 | 1;
  tableSurfaceY: number;
  targeting: {
    defId: string;
    selectedIds: string[];
  } | null;
  attackDrag: {
    attacker: BoardUnit;
    x: number;
    y: number;
    snappedTarget: ArrowSnapTarget | null;
  } | null;
  targetingSnappedTarget: ArrowSnapTarget | null;
  dragState: {
    x: number;
    y: number;
    cardType: CardType;
  } | null;
  pendingUnitPlay: PendingUnitPlay | null;
  lungeEvent: AttackLungeEvent | null;
  onSelectTargetUnit: (unit: BoardUnit, isEnemy: boolean) => void;
  onStartAttackDrag: (unit: BoardUnit, screenX: number, screenY: number, e: ThreeEvent<PointerEvent>) => void;
  onInspectCard: (def: CardDefinition) => void;
  onRegisterDropResolver?: (resolver: (clientX: number, clientY: number) => DropTargetResult) => void;
  onRegisterArrowTargetResolver?: (
    resolver: (
      clientX: number,
      clientY: number,
      mode: ArrowTargetMode,
      attacker?: BoardUnit
    ) => ArrowSnapTarget | null
  ) => void;
}

interface SlotPadProps {
  x: number;
  y: number;
  z: number;
  width?: number;
  height?: number;
  color: string;
  rimColor: string;
  highlighted?: boolean;
  dimmed?: boolean;
}

const SlotPad3D: React.FC<SlotPadProps> = ({
  x,
  y,
  z,
  width = CARD_WIDTH,
  height = CARD_HEIGHT,
  color,
  rimColor,
  highlighted = false,
  dimmed = false,
}) => {
  const planeGeom = useMemo(() => createRoundedPlaneGeometry(width, height, CARD_RADIUS), [width, height]);
  const rimGeom = useMemo(() => getRoundedRimGeometry(width, height, 0.025, CARD_RADIUS + 0.01), [width, height]);

  useEffect(() => {
    return () => {
      planeGeom.dispose();
    };
  }, [planeGeom]);

  return (
    <group position={[x, y, z]}>
      <mesh geometry={planeGeom} receiveShadow>
        <meshBasicMaterial
          color={highlighted ? '#fbbf24' : color}
          transparent
          opacity={highlighted ? 0.28 : dimmed ? 0.08 : 0.2}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={rimGeom} position={[0, 0.002, 0]}>
        <meshBasicMaterial
          color={highlighted ? '#fbbf24' : rimColor}
          transparent
          opacity={highlighted ? 0.95 : dimmed ? 0.18 : 0.45}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

interface DeckStack3DProps {
  x: number;
  y: number;
  z: number;
  count: number;
  accentColor: string;
}

const DeckStack3D: React.FC<DeckStack3DProps> = ({ x, y, z, count, accentColor }) => {
  const deckScale = 0.78;
  const geom = useMemo(() => getRoundedCardGeometry(), []);
  const backTexture = useMemo(() => getCardBackTexture(), []);

  const materials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.65,
      metalness: 0.08,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: backTexture,
      roughness: 0.56,
      metalness: 0.04,
    });
    return [edgeMat, backMat, backMat];
  }, [backTexture]);

  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose());
    };
  }, [materials]);

  const stackThickness = Math.max(0.02, Math.min(0.28, count * 0.009));
  const stackScaleY = stackThickness / CARD_THICKNESS;

  return (
    <group position={[x, y, z]}>
      <SlotPad3D
        x={0}
        y={0.003}
        z={0}
        width={CARD_WIDTH * deckScale}
        height={CARD_HEIGHT * deckScale}
        color="#0f172a"
        rimColor={accentColor}
      />
      {count > 0 && (
        <mesh
          geometry={geom}
          material={materials}
          position={[0, stackThickness / 2 + 0.005, 0]}
          scale={[deckScale, stackScaleY, deckScale]}
          castShadow
          receiveShadow
        />
      )}
      <Html
        position={[0, stackThickness + 0.06, CARD_HEIGHT * deckScale * 0.42]}
        center
        style={{ pointerEvents: 'none' }}
      >
        <div
          className="px-2 py-0.5 rounded-full bg-slate-950/90 border text-[11px] font-bold shadow-lg whitespace-nowrap"
          style={{ borderColor: accentColor, color: accentColor }}
        >
          {count}
        </div>
      </Html>
    </group>
  );
};

export const TableBoard3D: React.FC<TableBoard3DProps> = ({
  gameState,
  myIndex,
  tableSurfaceY,
  targeting,
  attackDrag,
  targetingSnappedTarget,
  dragState,
  pendingUnitPlay,
  lungeEvent,
  onSelectTargetUnit,
  onStartAttackDrag,
  onInspectCard,
  onRegisterDropResolver,
  onRegisterArrowTargetResolver,
}) => {
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const tablePlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -tableSurfaceY), [tableSurfaceY]);
  const [hoveredDrop, setHoveredDrop] = useState<DropTargetResult>(null);

  const me = gameState.players[myIndex];
  const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;
  const opp = gameState.players[oppIndex];
  const isMyTurn = gameState.activePlayerIndex === myIndex && gameState.phase === 'playing';
  const canAttackPhase = isMyTurn && gameState.turnPhase === 'battle';
  const targetingDef = targeting ? CARDS[targeting.defId] : null;
  const targetingType = targetingDef?.needsTarget;

  const projectPoint = useMemo(() => {
    return (wx: number, wy: number, wz: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      const v = new THREE.Vector3(wx, wy, wz).project(camera);
      return {
        x: rect.left + ((v.x + 1) / 2) * rect.width,
        y: rect.top + ((-v.y + 1) / 2) * rect.height,
      };
    };
  }, [camera, gl.domElement]);

  const getCardScreenBounds = useMemo(() => {
    return (cx: number, cz: number, cardScale = 1, padPx = 14) => {
      const hw = (CARD_WIDTH * cardScale) / 2;
      const hh = (CARD_HEIGHT * cardScale) / 2;
      const pMin = projectPoint(cx - hw, tableSurfaceY, cz - hh);
      const pMax = projectPoint(cx + hw, tableSurfaceY, cz + hh);
      const center = projectPoint(cx, tableSurfaceY + 0.06, cz);
      const left = Math.min(pMin.x, pMax.x) - padPx;
      const right = Math.max(pMin.x, pMax.x) + padPx;
      const top = Math.min(pMin.y, pMax.y) - padPx;
      const bottom = Math.max(pMin.y, pMax.y) + padPx;
      return { left, right, top, bottom, centerX: center.x, centerY: center.y };
    };
  }, [projectPoint, tableSurfaceY]);

  const resolveAtScreenPos = useMemo(() => {
    return (clientX: number, clientY: number): DropTargetResult => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(tablePlane, hit)) return null;

      // Check Field Zone first
      const fieldHalfW = CARD_WIDTH * 0.48;
      const fieldHalfH = CARD_HEIGHT * 0.48;
      if (
        Math.abs(hit.x - FIELD_POS_XZ[0]) <= fieldHalfW &&
        Math.abs(hit.z - FIELD_POS_XZ[1]) <= fieldHalfH
      ) {
        return { zone: 'field', worldX: hit.x, worldZ: hit.z };
      }

      // Check player 3 unit slots
      const slotHalfW = CARD_WIDTH * 0.53;
      const slotHalfH = CARD_HEIGHT * 0.52;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(hit.x - SLOT_X[i]) <= slotHalfW && Math.abs(hit.z - ALLY_ROW_Z) <= slotHalfH) {
          return { zone: 'player_slot', slotIndex: i, worldX: hit.x, worldZ: hit.z };
        }
      }

      // Check general playable board area (for spells on arena, excluding hand area)
      if (hit.x >= -1.95 && hit.x <= 1.95 && hit.z >= -1.85 && hit.z <= 1.85) {
        return { zone: 'board', worldX: hit.x, worldZ: hit.z };
      }

      return null;
    };
  }, [camera, gl.domElement, raycaster, tablePlane]);

  const resolveArrowTargetAtScreenPos = useMemo(() => {
    return (
      clientX: number,
      clientY: number,
      mode: ArrowTargetMode,
      attacker?: BoardUnit
    ): ArrowSnapTarget | null => {
      if (mode === 'attack' || mode === 'enemy_unit') {
        for (let i = 0; i < 3; i++) {
          const unit = opp.board[i];
          if (!unit) continue;
          const b = getCardScreenBounds(SLOT_X[i], OPP_ROW_Z, 1, 16);
          if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) {
            return {
              kind: 'enemy_unit',
              unit,
              centerX: b.centerX,
              centerY: b.centerY,
            };
          }
        }
      }

      if (mode === 'attack' && attacker) {
        if (canUnitDirectAttack(gameState, myIndex, attacker)) {
          const b = getCardScreenBounds(OPP_AVATAR_XZ[0], OPP_AVATAR_XZ[1], 0.88, 18);
          if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) {
            return {
              kind: 'enemy_avatar',
              centerX: b.centerX,
              centerY: b.centerY,
            };
          }
        }
      }

      if (mode === 'ally_unit' || mode === 'ally_inherit_unit') {
        for (let i = 0; i < 3; i++) {
          const unit = me.board[i];
          if (!unit) continue;
          if (mode === 'ally_inherit_unit') {
            const { keywords } = getEffectiveUnit(gameState, myIndex, unit);
            if (!keywords.includes('สืบทอด')) continue;
          }
          const b = getCardScreenBounds(SLOT_X[i], ALLY_ROW_Z, 1, 16);
          if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) {
            return {
              kind: 'ally_unit',
              unit,
              centerX: b.centerX,
              centerY: b.centerY,
            };
          }
        }
      }

      return null;
    };
  }, [gameState, getCardScreenBounds, me.board, myIndex, opp.board]);

  useEffect(() => {
    onRegisterDropResolver?.(resolveAtScreenPos);
  }, [onRegisterDropResolver, resolveAtScreenPos]);

  useEffect(() => {
    onRegisterArrowTargetResolver?.(resolveArrowTargetAtScreenPos);
  }, [onRegisterArrowTargetResolver, resolveArrowTargetAtScreenPos]);

  const lastDragCheck = useRef('');
  useFrame(() => {
    if (!dragState) {
      if (lastDragCheck.current !== '') {
        lastDragCheck.current = '';
        setHoveredDrop(null);
      }
      return;
    }
    const res = resolveAtScreenPos(dragState.x, dragState.y);
    const key = res ? (res.zone === 'player_slot' ? `slot-${res.slotIndex}` : res.zone) : 'none';
    if (key !== lastDragCheck.current) {
      lastDragCheck.current = key;
      setHoveredDrop(res);
    }
  });

  const oppAvatarTexture = useMemo(
    () =>
      getPlayerAvatarTexture({
        name: opp.name,
        hp: opp.hp,
        maxHp: opp.maxHp,
        isEnemy: true,
        isActiveTurn: gameState.activePlayerIndex === oppIndex,
        barrierActive: opp.barrierActive,
      }),
    [opp.name, opp.hp, opp.maxHp, gameState.activePlayerIndex, oppIndex, opp.barrierActive]
  );

  const allyAvatarTexture = useMemo(
    () =>
      getPlayerAvatarTexture({
        name: me.name,
        hp: me.hp,
        maxHp: me.maxHp,
        isEnemy: false,
        isActiveTurn: gameState.activePlayerIndex === myIndex,
        barrierActive: me.barrierActive,
      }),
    [me.name, me.hp, me.maxHp, gameState.activePlayerIndex, myIndex, me.barrierActive]
  );

  const attackCanDirect = useMemo(() => {
    if (!attackDrag) return false;
    return canUnitDirectAttack(gameState, myIndex, attackDrag.attacker);
  }, [attackDrag, gameState, myIndex]);

  const oppHandCount = opp.hand.length;

  return (
    <group>
      {/* Translucent 3D Enemy Unit Slots */}
      {SLOT_X.map((sx, idx) => (
        <SlotPad3D
          key={`opp-slot-${idx}`}
          x={sx}
          y={tableSurfaceY + 0.004}
          z={OPP_ROW_Z}
          color="#0f172a"
          rimColor="#475569"
          dimmed={Boolean(targeting && targetingType !== 'enemy_unit')}
        />
      ))}

      {/* Translucent 3D Field Zone Slot */}
      <SlotPad3D
        x={FIELD_POS_XZ[0]}
        y={tableSurfaceY + 0.004}
        z={FIELD_POS_XZ[1]}
        width={CARD_WIDTH * 0.88}
        height={CARD_HEIGHT * 0.88}
        color="#2e1065"
        rimColor="#a855f7"
        highlighted={Boolean(
          dragState?.cardType === 'field' && hoveredDrop?.zone === 'field'
        )}
      />

      {/* Translucent 3D Player Unit Slots */}
      {SLOT_X.map((sx, idx) => {
        const slotOccupied =
          me.board[idx] !== null || (pendingUnitPlay !== null && pendingUnitPlay.slotIndex === idx);
        const isHoveredDrop =
          dragState?.cardType === 'unit' &&
          hoveredDrop?.zone === 'player_slot' &&
          hoveredDrop.slotIndex === idx &&
          !slotOccupied;
        return (
          <SlotPad3D
            key={`ally-slot-${idx}`}
            x={sx}
            y={tableSurfaceY + 0.004}
            z={ALLY_ROW_Z}
            color="#0f172a"
            rimColor="#475569"
            highlighted={isHoveredDrop}
            dimmed={Boolean(
              targeting &&
                targetingType !== 'ally_unit' &&
                targetingType !== 'ally_unit_2' &&
                targetingType !== 'ally_inherit_unit'
            )}
          />
        );
      })}

      {/* Field Zone Active 3D Card */}
      {gameState.fieldZone && (
        <TableCard3D
          key={gameState.fieldZone.instanceId}
          defId={gameState.fieldZone.defId}
          position={[FIELD_POS_XZ[0], tableSurfaceY, FIELD_POS_XZ[1]]}
          scale={0.84}
          isFieldCard
          onRightClick={() => onInspectCard(CARDS[gameState.fieldZone!.defId])}
        />
      )}

      {/* Enemy Board Unit 3D Cards */}
      {opp.board.map((unit, idx) => {
        if (!unit) return null;
        const eff = getEffectiveUnit(gameState, oppIndex, unit);
        const isSpellTarget = Boolean(targeting && targetingType === 'enemy_unit');
        const isAttackTarget = Boolean(attackDrag);
        const isSnapped =
          attackDrag?.snappedTarget?.unit?.instanceId === unit.instanceId ||
          targetingSnappedTarget?.unit?.instanceId === unit.instanceId;
        const isDimmed = Boolean(targeting && !isSpellTarget);
        const isLunging = lungeEvent && lungeEvent.attackerInstanceId === unit.instanceId;
        const lungeData = isLunging
          ? {
              dx: lungeEvent.targetX - SLOT_X[idx],
              dz: lungeEvent.targetZ - OPP_ROW_Z,
              ts: lungeEvent.ts,
            }
          : null;

        return (
          <TableCard3D
            key={unit.instanceId}
            defId={unit.defId}
            position={[SLOT_X[idx], tableSurfaceY, OPP_ROW_Z]}
            atk={eff.atk}
            hp={eff.hp}
            baseAtk={unit.baseAtk}
            baseHp={unit.baseHp}
            frozen={unit.frozenNextTurn}
            cannotBlock={Boolean(unit.cannotBlockThisTurn)}
            selected={isSnapped}
            isValidTarget={isSpellTarget || isAttackTarget}
            isDimmed={isDimmed}
            lungeData={lungeData}
            onClick={() => onSelectTargetUnit(unit, true)}
            onRightClick={() => onInspectCard(CARDS[unit.defId])}
          />
        );
      })}

      {/* Player Board Unit 3D Cards (with optimistic glide-then-drop slot animation) */}
      {[0, 1, 2].map((idx) => {
        const serverUnit = me.board[idx];
        const optimisticMatch =
          !serverUnit && pendingUnitPlay && pendingUnitPlay.slotIndex === idx ? pendingUnitPlay : null;

        if (!serverUnit && !optimisticMatch) return null;

        const instanceId = serverUnit ? serverUnit.instanceId : optimisticMatch!.instanceId;
        const defId = serverUnit ? serverUnit.defId : optimisticMatch!.defId;
        const def = CARDS[defId];
        const eff = serverUnit ? getEffectiveUnit(gameState, myIndex, serverUnit) : null;
        const isInheritTarget = Boolean(eff?.keywords.includes('สืบทอด'));

        const isValidTarget = Boolean(
          targeting &&
            (targetingType === 'ally_unit' ||
              targetingType === 'ally_unit_2' ||
              (targetingType === 'ally_inherit_unit' && isInheritTarget))
        );
        const isSelectedTarget = Boolean(
          targeting?.selectedIds.includes(instanceId) ||
            targetingSnappedTarget?.unit?.instanceId === instanceId
        );
        const isDimmed = Boolean(targeting && !isValidTarget);
        const canAttack = Boolean(
          serverUnit && serverUnit.ready && canAttackPhase && !targeting && eff && eff.atk > 0
        );
        const isAttackingThis = attackDrag?.attacker.instanceId === instanceId;
        const isLunging = lungeEvent && lungeEvent.attackerInstanceId === instanceId;
        const lungeData = isLunging
          ? {
              dx: lungeEvent.targetX - SLOT_X[idx],
              dz: lungeEvent.targetZ - ALLY_ROW_Z,
              ts: lungeEvent.ts,
            }
          : null;

        const spawnFrom: [number, number] | null =
          pendingUnitPlay && pendingUnitPlay.instanceId === instanceId
            ? [pendingUnitPlay.fromX, pendingUnitPlay.fromZ]
            : null;

        return (
          <TableCard3D
            key={instanceId}
            defId={defId}
            position={[SLOT_X[idx], tableSurfaceY, ALLY_ROW_Z]}
            atk={eff ? eff.atk : def.atk}
            hp={eff ? eff.hp : def.hp}
            baseAtk={serverUnit ? serverUnit.baseAtk : def.atk}
            baseHp={serverUnit ? serverUnit.baseHp : def.hp}
            ready={canAttack}
            frozen={Boolean(serverUnit?.frozenNextTurn)}
            cannotBlock={Boolean(serverUnit?.cannotBlockThisTurn)}
            selected={isAttackingThis || isSelectedTarget}
            isValidTarget={isValidTarget}
            isDimmed={isDimmed}
            lungeData={lungeData}
            spawnFrom={spawnFrom}
            onPointerDown={(e) => {
              if (!serverUnit || !canAttack) return;
              const center = projectPoint(SLOT_X[idx], tableSurfaceY + 0.06, ALLY_ROW_Z);
              onStartAttackDrag(serverUnit, center.x, center.y, e);
            }}
            onClick={() => {
              if (serverUnit && targeting) {
                onSelectTargetUnit(serverUnit, false);
              }
            }}
            onRightClick={() => onInspectCard(def)}
          />
        );
      })}

      {/* Enemy Player Representative 3D Card (Top-Left of Tablecloth) */}
      <TableCard3D
        key={`opp-avatar-${opp.id}`}
        customFrontTexture={oppAvatarTexture}
        position={[OPP_AVATAR_XZ[0], tableSurfaceY, OPP_AVATAR_XZ[1]]}
        scale={0.88}
        selected={attackDrag?.snappedTarget?.kind === 'enemy_avatar'}
        isValidTarget={attackCanDirect}
        interactive={attackCanDirect}
      />

      {/* Player Representative 3D Card (Bottom-Right of Tablecloth) */}
      <TableCard3D
        key={`ally-avatar-${me.id}`}
        customFrontTexture={allyAvatarTexture}
        position={[ALLY_AVATAR_XZ[0], tableSurfaceY, ALLY_AVATAR_XZ[1]]}
        scale={0.88}
        interactive={false}
      />

      {/* Player & Opponent 3D Stacked Decks */}
      <DeckStack3D
        x={ALLY_DECK_XZ[0]}
        y={tableSurfaceY}
        z={ALLY_DECK_XZ[1]}
        count={me.deck.length}
        accentColor="#38bdf8"
      />
      <DeckStack3D
        x={OPP_DECK_XZ[0]}
        y={tableSurfaceY}
        z={OPP_DECK_XZ[1]}
        count={opp.deck.length}
        accentColor="#fb7185"
      />

      {/* Opponent Face-Down Fanned 3D Hand at Top Edge of Table */}
      {opp.hand.map((_, idx) => {
        const mid = (oppHandCount - 1) / 2;
        const offset = idx - mid;
        const spacing = Math.min(0.42, 2.7 / Math.max(1, oppHandCount));
        const x = offset * spacing;
        const z = -2.32 - (offset * offset) * 0.032;
        const rotY = offset * 0.12;
        return (
          <TableCard3D
            key={`opp-hand-${idx}`}
            position={[x, tableSurfaceY + 0.04 + idx * 0.004, z]}
            rotationY={rotY}
            scale={0.56}
            faceDown
            interactive={false}
          />
        );
      })}

      {/* 3D Card Ability Effects on the Board */}
      <Suspense fallback={null}>
        <BoardEffects3D
          effects={gameState.recentEffects}
          myIndex={myIndex}
          tableSurfaceY={tableSurfaceY}
        />
      </Suspense>
    </group>
  );
};
