import * as THREE from 'three';
import { BoardUnit } from '../types/game';

export const CARD_WIDTH = 0.82;
export const CARD_HEIGHT = 1.15;
export const CARD_THICKNESS = 0.022;
export const CARD_RADIUS = 0.055;

export const SLOT_X = [-1.02, 0, 1.02] as const;
export const OPP_ROW_Z = -1.16;
export const ALLY_ROW_Z = 1.16;
export const FIELD_POS_XZ: [number, number] = [0, 0];
export const ALLY_DECK_XZ: [number, number] = [-2.48, 1.68];
export const OPP_DECK_XZ: [number, number] = [2.48, -1.68];
export const OPP_AVATAR_XZ: [number, number] = [-2.48, -1.68];
export const ALLY_AVATAR_XZ: [number, number] = [2.48, 1.68];

export type DropTargetResult =
  | { zone: 'player_slot'; slotIndex: number; worldX: number; worldZ: number }
  | { zone: 'field'; worldX: number; worldZ: number }
  | { zone: 'board'; worldX: number; worldZ: number }
  | null;

export type ArrowTargetMode = 'attack' | 'enemy_unit' | 'ally_unit' | 'ally_inherit_unit';

export interface ArrowSnapTarget {
  kind: 'enemy_unit' | 'ally_unit' | 'enemy_avatar';
  unit?: BoardUnit;
  centerX: number;
  centerY: number;
}

export interface AttackLungeEvent {
  attackerInstanceId: string;
  targetX: number;
  targetZ: number;
  ts: number;
}

export interface PendingUnitPlay {
  instanceId: string;
  defId: string;
  slotIndex: number;
  fromX: number;
  fromZ: number;
}

const cardGeometryCache = new Map<string, THREE.BufferGeometry>();
const rimGeometryCache = new Map<string, THREE.BufferGeometry>();

/**
 * Builds a rounded-rectangle extruded 3D card geometry lying flat on XZ,
 * with +Y as the front face, -Y as the back face, and normalized [0..1] UVs
 * for front (group 1), back (group 2), and side rim (group 0).
 */
export function getRoundedCardGeometry(
  width = CARD_WIDTH,
  height = CARD_HEIGHT,
  thickness = CARD_THICKNESS,
  radius = CARD_RADIUS
): THREE.BufferGeometry {
  const key = `${width}|${height}|${thickness}|${radius}`;
  const cached = cardGeometryCache.get(key);
  if (cached) return cached;

  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.4, hh * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const bevel = Math.min(0.006, thickness * 0.3);
  const innerDepth = Math.max(0.004, thickness - bevel * 2);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });

  // Center along Z first, then rotate so card lies flat on XZ with front facing +Y
  geom.translate(0, 0, -innerDepth / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();

  // Recompute UVs and split groups into [side=0, front(+Y)=1, back(-Y)=2]
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  geom.dispose();

  const pos = nonIndexed.attributes.position;
  const norm = nonIndexed.attributes.normal;
  const uv = nonIndexed.attributes.uv;

  nonIndexed.computeBoundingBox();
  const bb = nonIndexed.boundingBox!;
  const totalW = bb.max.x - bb.min.x || width;
  const totalH = bb.max.z - bb.min.z || height;

  const triCount = pos.count / 3;
  const sideIndices: number[] = [];
  const frontIndices: number[] = [];
  const backIndices: number[] = [];

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const ny = (norm.getY(i0) + norm.getY(i0 + 1) + norm.getY(i0 + 2)) / 3;

    if (ny > 0.72) {
      frontIndices.push(i0, i0 + 1, i0 + 2);
      for (let k = 0; k < 3; k++) {
        const idx = i0 + k;
        const u = (pos.getX(idx) - bb.min.x) / totalW;
        // +Z points toward player (bottom of card), -Z points toward opponent (top of card)
        const v = 1 - (pos.getZ(idx) - bb.min.z) / totalH;
        uv.setXY(idx, u, v);
      }
    } else if (ny < -0.72) {
      backIndices.push(i0, i0 + 1, i0 + 2);
      for (let k = 0; k < 3; k++) {
        const idx = i0 + k;
        // Mirror X so when flipped 180 deg around Z/X, back texture reads upright
        const u = 1 - (pos.getX(idx) - bb.min.x) / totalW;
        const v = 1 - (pos.getZ(idx) - bb.min.z) / totalH;
        uv.setXY(idx, u, v);
      }
    } else {
      sideIndices.push(i0, i0 + 1, i0 + 2);
    }
  }

  // Reorder vertices by group so draw groups are contiguous
  const orderedIndices = [...sideIndices, ...frontIndices, ...backIndices];
  const newPos = new Float32Array(orderedIndices.length * 3);
  const newNorm = new Float32Array(orderedIndices.length * 3);
  const newUv = new Float32Array(orderedIndices.length * 2);

  for (let i = 0; i < orderedIndices.length; i++) {
    const src = orderedIndices[i];
    newPos[i * 3] = pos.getX(src);
    newPos[i * 3 + 1] = pos.getY(src);
    newPos[i * 3 + 2] = pos.getZ(src);

    newNorm[i * 3] = norm.getX(src);
    newNorm[i * 3 + 1] = norm.getY(src);
    newNorm[i * 3 + 2] = norm.getZ(src);

    newUv[i * 2] = uv.getX(src);
    newUv[i * 2 + 1] = uv.getY(src);
  }

  nonIndexed.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  nonIndexed.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
  nonIndexed.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
  nonIndexed.clearGroups();

  let offset = 0;
  if (sideIndices.length > 0) {
    nonIndexed.addGroup(offset, sideIndices.length, 0);
    offset += sideIndices.length;
  }
  if (frontIndices.length > 0) {
    nonIndexed.addGroup(offset, frontIndices.length, 1);
    offset += frontIndices.length;
  }
  if (backIndices.length > 0) {
    nonIndexed.addGroup(offset, backIndices.length, 2);
  }

  cardGeometryCache.set(key, nonIndexed);
  return nonIndexed;
}

export function getRoundedRimGeometry(
  width: number,
  height: number,
  border = 0.045,
  radius = CARD_RADIUS + 0.02
): THREE.BufferGeometry {
  const key = `${width}|${height}|${border}|${radius}`;
  const cached = rimGeometryCache.get(key);
  if (cached) return cached;

  const hw = width / 2 + border;
  const hh = height / 2 + border;
  const r = radius;

  const outer = new THREE.Shape();
  outer.moveTo(-hw + r, -hh);
  outer.lineTo(hw - r, -hh);
  outer.quadraticCurveTo(hw, -hh, hw, -hh + r);
  outer.lineTo(hw, hh - r);
  outer.quadraticCurveTo(hw, hh, hw - r, hh);
  outer.lineTo(-hw + r, hh);
  outer.quadraticCurveTo(-hw, hh, -hw, hh - r);
  outer.lineTo(-hw, -hh + r);
  outer.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const ihw = width / 2 - 0.01;
  const ihh = height / 2 - 0.01;
  const ir = Math.max(0.01, r - border);
  const hole = new THREE.Path();
  hole.moveTo(-ihw + ir, -ihh);
  hole.lineTo(ihw - ir, -ihh);
  hole.quadraticCurveTo(ihw, -ihh, ihw, -ihh + ir);
  hole.lineTo(ihw, ihh - ir);
  hole.quadraticCurveTo(ihw, ihh, ihw - ir, ihh);
  hole.lineTo(-ihw + ir, ihh);
  hole.quadraticCurveTo(-ihw, ihh, -ihw, ihh - ir);
  hole.lineTo(-ihw, -ihh + ir);
  hole.quadraticCurveTo(-ihw, -ihh, -ihw + ir, -ihh);

  outer.holes.push(hole);

  const geom = new THREE.ShapeGeometry(outer, 8);
  geom.rotateX(-Math.PI / 2);
  rimGeometryCache.set(key, geom);
  return geom;
}

export function createRoundedPlaneGeometry(
  width: number,
  height: number,
  radius = CARD_RADIUS
): THREE.BufferGeometry {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.4, hh * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geom = new THREE.ShapeGeometry(shape, 8);
  geom.rotateX(-Math.PI / 2);
  return geom;
}
