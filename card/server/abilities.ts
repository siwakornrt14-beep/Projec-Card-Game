import { CARDS } from '../src/data/cards';
import {
  AbilityEffectKind,
  AbilityEffectTarget,
  BoardUnit,
  CardInstance,
  GameState,
} from '../src/types/game';
import { getEffectiveUnit } from '../src/utils/gameRules';

function findUnitSlot(state: GameState, playerIndex: 0 | 1, instanceId: string): number | undefined {
  const idx = state.players[playerIndex].board.findIndex((u) => u && u.instanceId === instanceId);
  return idx >= 0 ? idx : undefined;
}

function slotTarget(playerIndex: 0 | 1, slotIndex: number): AbilityEffectTarget {
  return { zone: 'slot', playerIndex, slotIndex };
}

function avatarTarget(playerIndex: 0 | 1): AbilityEffectTarget {
  return { zone: 'avatar', playerIndex };
}

function allOccupiedSlots(state: GameState, playerIndex: 0 | 1, excludeInstanceId?: string): AbilityEffectTarget[] {
  const targets: AbilityEffectTarget[] = [];
  state.players[playerIndex].board.forEach((u, idx) => {
    if (u && u.instanceId !== excludeInstanceId) {
      targets.push(slotTarget(playerIndex, idx));
    }
  });
  return targets;
}

function destroyUnitOnBoard(state: GameState, ownerIndex: 0 | 1, target: BoardUnit) {
  const eff = getEffectiveUnit(state, ownerIndex, target);
  target.hpModifier -= Math.max(0, eff.hp);
}

function resolveTargetIds(targetInstanceId?: string, targetInstanceIds?: string[], limit = 2): string[] {
  const raw =
    targetInstanceIds && targetInstanceIds.length > 0
      ? targetInstanceIds
      : targetInstanceId
        ? [targetInstanceId]
        : [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      unique.push(id);
      if (unique.length >= limit) break;
    }
  }
  return unique;
}

export interface AbilityHelpers {
  addLog: (state: GameState, msg: string) => void;
  cleanupDeadUnits: (state: GameState) => void;
  dealDamageToPlayer: (state: GameState, targetPlayerIndex: 0 | 1, amount: number) => void;
  discardHandCard: (state: GameState, playerIndex: 0 | 1, card: CardInstance) => void;
  enqueueUnitOnPlayAbilities: (state: GameState, playerIndex: 0 | 1, unitIds: string[]) => void;
  emitEffect: (
    state: GameState,
    playerIndex: 0 | 1,
    defId: string,
    kind: AbilityEffectKind,
    targets: AbilityEffectTarget[],
    source?: AbilityEffectTarget
  ) => void;
}

export interface AbilityContext {
  state: GameState;
  playerIndex: 0 | 1;
  enemyIndex: 0 | 1;
  targetInstanceId?: string;
  targetInstanceIds?: string[];
  helpers: AbilityHelpers;
}

export type UnitOnPlayHandler = (ctx: AbilityContext, unit: BoardUnit) => void;
export type SpellHandler = (ctx: AbilityContext) => void;
export type BattleStartHandler = (
  state: GameState,
  playerIndex: 0 | 1,
  unit: BoardUnit,
  addLog: (state: GameState, msg: string) => void,
  emitEffect?: AbilityHelpers['emitEffect']
) => void;

export const UNIT_ON_PLAY_ABILITIES: Record<string, UnitOnPlayHandler> = {
  '1.3': ({ state, playerIndex, targetInstanceId, helpers }, unit) => {
    const player = state.players[playerIndex];
    const def = CARDS[unit.defId];
    if (!targetInstanceId) {
      helpers.addLog(state, `⏭️ ยกเลิกการค้นหาเวทจากความสามารถของ ${def.name}`);
      return;
    }
    const spellIdx = player.deck.findIndex(
      (c) => c.instanceId === targetInstanceId && CARDS[c.defId].type === 'spell'
    );
    if (spellIdx !== -1 && player.hand.length < 10) {
      const [spellCard] = player.deck.splice(spellIdx, 1);
      spellCard.manaDiscount = (spellCard.manaDiscount ?? 0) + 1;
      player.hand.push(spellCard);
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      if (srcSlot !== undefined) {
        helpers.emitEffect(state, playerIndex, unit.defId, 'arcane', [slotTarget(playerIndex, srcSlot)]);
      }
      helpers.addLog(state, `✨ ${def.name} ค้นหาเวท ${CARDS[spellCard.defId].name} ขึ้นมือ (ลดค่าร่าย 1)`);
    }
  },

  '1.4': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }, unit) => {
    if (!targetInstanceId) return;
    const enemy = state.players[enemyIndex];
    const targetIdx = enemy.board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? enemy.board[targetIdx] : null;
    if (target) {
      target.frozenNextTurn = true;
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'frost',
        [slotTarget(enemyIndex, targetIdx)],
        srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : undefined
      );
      helpers.addLog(state, `❄️ ${CARDS[unit.defId].name} แช่แข็ง ${CARDS[target.defId].name} ไม่ให้รีเฟรชเทิร์นหน้า`);
    }
  },

  '1.5': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }, unit) => {
    if (!targetInstanceId) return;
    const enemy = state.players[enemyIndex];
    const targetIdx = enemy.board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? enemy.board[targetIdx] : null;
    if (target) {
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'destroy',
        [slotTarget(enemyIndex, targetIdx)],
        srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : undefined
      );
      destroyUnitOnBoard(state, enemyIndex, target);
      helpers.cleanupDeadUnits(state);
    }
  },

  '2.2': ({ state, playerIndex, targetInstanceId, helpers }, unit) => {
    const player = state.players[playerIndex];
    if (player.hand.length > 0 && targetInstanceId) {
      const discardIdx = player.hand.findIndex((c) => c.instanceId === targetInstanceId);
      if (discardIdx !== -1) {
        const [discarded] = player.hand.splice(discardIdx, 1);
        helpers.discardHandCard(state, playerIndex, discarded);
        const foundIdx = player.deck.findIndex((c) => c.defId === '2.1');
        if (foundIdx !== -1 && player.hand.length < 10) {
          const [found] = player.deck.splice(foundIdx, 1);
          player.hand.push(found);
          const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
          if (srcSlot !== undefined) {
            helpers.emitEffect(state, playerIndex, unit.defId, 'arcane', [slotTarget(playerIndex, srcSlot)]);
          }
          helpers.addLog(state, `🔍 ${CARDS[unit.defId].name} ทิ้ง ${CARDS[discarded.defId].name} และนำ ${CARDS['2.1'].name} ขึ้นมือ`);
        }
      }
    }
  },

  '2.5': ({ state, playerIndex, targetInstanceId, helpers }, unit) => {
    const player = state.players[playerIndex];
    if (player.hand.length > 0 && targetInstanceId) {
      const discardIdx = player.hand.findIndex((c) => c.instanceId === targetInstanceId);
      if (discardIdx !== -1) {
        const [discarded] = player.hand.splice(discardIdx, 1);
        helpers.discardHandCard(state, playerIndex, discarded);
        const foundIdx = player.deck.findIndex((c) => c.defId === '2.4');
        if (foundIdx !== -1 && player.hand.length < 10) {
          const [found] = player.deck.splice(foundIdx, 1);
          player.hand.push(found);
          const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
          if (srcSlot !== undefined) {
            helpers.emitEffect(state, playerIndex, unit.defId, 'arcane', [slotTarget(playerIndex, srcSlot)]);
          }
          helpers.addLog(state, `🔍 ${CARDS[unit.defId].name} ทิ้ง ${CARDS[discarded.defId].name} และนำ ${CARDS['2.4'].name} ขึ้นมือ`);
        }
      }
    }
  },

  '2.6': ({ state, playerIndex, helpers }, unit) => {
    const player = state.players[playerIndex];
    const destroyedTargets: AbilityEffectTarget[] = [];
    let destroyedBoardUnits = 0;
    for (let i = 0; i < 3; i++) {
      const u = player.board[i];
      if (u && u.instanceId !== unit.instanceId) {
        destroyedTargets.push(slotTarget(playerIndex, i));
        player.graveyard.push({ instanceId: u.instanceId, defId: u.defId });
        player.board[i] = null;
        destroyedBoardUnits++;
      }
    }
    let discardedHandCount = 0;
    while (player.hand.length > 0) {
      const c = player.hand.pop()!;
      helpers.discardHandCard(state, playerIndex, c);
      discardedHandCount++;
    }
    const sacrificedCount = destroyedBoardUnits + discardedHandCount;
    if (sacrificedCount >= 1 && !unit.grantedKeywords.includes('ทะลวง')) unit.grantedKeywords.push('ทะลวง');
    if (sacrificedCount >= 2 && !unit.grantedKeywords.includes('ฉับพลัน')) unit.grantedKeywords.push('ฉับพลัน');
    if (sacrificedCount >= 3 && !unit.grantedKeywords.includes('เหนือกว่า')) unit.grantedKeywords.push('เหนือกว่า');
    const selfSlot = findUnitSlot(state, playerIndex, unit.instanceId);
    const fxTargets = [...destroyedTargets, ...(selfSlot !== undefined ? [slotTarget(playerIndex, selfSlot)] : [])];
    if (fxTargets.length > 0) {
      helpers.emitEffect(state, playerIndex, unit.defId, 'destroy', fxTargets);
    }
    helpers.addLog(
      state,
      `🔥 ${CARDS[unit.defId].name} ทำลายยูนิตบนสนาม ${destroyedBoardUnits} ใบและทิ้งการ์ดบนมือ ${discardedHandCount} ใบ (รวม ${sacrificedCount} ใบ)! ได้รับคีย์เวิร์ด: ${unit.grantedKeywords.join(', ') || 'ไม่มี'}`
    );
  },

  // Deck 3 (Midrange)
  'quaver': ({ state, playerIndex, targetInstanceId, helpers }, unit) => {
    if (!targetInstanceId) return;
    const player = state.players[playerIndex];
    const handCard = player.hand.find((c) => c.instanceId === targetInstanceId && CARDS[c.defId].type === 'unit');
    if (handCard) {
      handCard.atkBuff = (handCard.atkBuff ?? 0) + 1;
      handCard.hpBuff = (handCard.hpBuff ?? 0) + 1;
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'buff',
        [srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : avatarTarget(playerIndex)]
      );
      helpers.addLog(state, `🎵 ${CARDS[unit.defId].name} มอบ +1/+1 ให้ ${CARDS[handCard.defId].name} ในมือ`);
    }
  },

  'beat': ({ state, playerIndex, helpers }, unit) => {
    const player = state.players[playerIndex];
    let buffed = 0;
    const targets: AbilityEffectTarget[] = [];
    player.board.forEach((u, idx) => {
      if (u && u.instanceId !== unit.instanceId) {
        u.atkModifier += 1;
        u.hpModifier += 1;
        targets.push(slotTarget(playerIndex, idx));
        buffed++;
      }
    });
    const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
    if (targets.length > 0 || srcSlot !== undefined) {
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'buff',
        targets.length > 0 ? targets : [slotTarget(playerIndex, srcSlot!)],
        srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : undefined
      );
    }
    helpers.addLog(state, `🥁 ${CARDS[unit.defId].name} มอบ +1/+1 ให้ยูนิตฝ่ายเราใบอื่น ${buffed} ตัว`);
  },

  'penny': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }, unit) => {
    if (!targetInstanceId) return;
    const enemy = state.players[enemyIndex];
    const targetIdx = enemy.board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? enemy.board[targetIdx] : null;
    if (target) {
      target.atkModifier -= 2;
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'debuff',
        [slotTarget(enemyIndex, targetIdx)],
        srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : undefined
      );
      helpers.addLog(state, `🪙 ${CARDS[unit.defId].name} ลดพลังโจมตี ${CARDS[target.defId].name} ลง -2/-0`);
    }
  },

  'rest': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }, unit) => {
    if (!targetInstanceId) return;
    const enemy = state.players[enemyIndex];
    const targetIdx = enemy.board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? enemy.board[targetIdx] : null;
    if (target) {
      target.cannotBlockThisTurn = true;
      target.frozenNextTurn = true;
      const srcSlot = findUnitSlot(state, playerIndex, unit.instanceId);
      helpers.emitEffect(
        state,
        playerIndex,
        unit.defId,
        'debuff',
        [slotTarget(enemyIndex, targetIdx)],
        srcSlot !== undefined ? slotTarget(playerIndex, srcSlot) : undefined
      );
      helpers.addLog(
        state,
        `🎶 ${CARDS[unit.defId].name} ทำให้ ${CARDS[target.defId].name} ป้องกันไม่ได้ในเทิร์นนี้ และโจมตีไม่ได้ในเทิร์นถัดไป`
      );
    }
  },
};

export const SPELL_ABILITIES: Record<string, SpellHandler> = {
  'mana_missile': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }) => {
    if (!targetInstanceId) return;
    const targetIdx = state.players[enemyIndex].board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? state.players[enemyIndex].board[targetIdx] : null;
    if (target) {
      helpers.emitEffect(
        state,
        playerIndex,
        'mana_missile',
        'projectile',
        [slotTarget(enemyIndex, targetIdx)],
        avatarTarget(playerIndex)
      );
      target.hpModifier -= 3;
      helpers.cleanupDeadUnits(state);
    }
  },

  'mana_boom': ({ state, playerIndex, helpers }) => {
    const targets = [...allOccupiedSlots(state, 0), ...allOccupiedSlots(state, 1)];
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, 'mana_boom', 'aoe_blast', targets, avatarTarget(playerIndex));
    }
    for (const p of state.players) {
      for (const u of p.board) {
        if (u) u.hpModifier -= 2;
      }
    }
    helpers.cleanupDeadUnits(state);
  },

  '1.1': ({ state, playerIndex, helpers }) => {
    const player = state.players[playerIndex];
    player.barrierActive = true;
    helpers.emitEffect(state, playerIndex, '1.1', 'barrier', [avatarTarget(playerIndex)]);
    helpers.addLog(state, `🛡️ ${player.name} เปิดใช้งานบาเรียป้องกันการโจมตี 1 ครั้ง`);
  },

  'wiper': ({ state, playerIndex, enemyIndex, helpers }) => {
    const targets = allOccupiedSlots(state, enemyIndex);
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, 'wiper', 'aoe_blast', targets, avatarTarget(playerIndex));
    }
    for (const u of state.players[enemyIndex].board) {
      if (u) destroyUnitOnBoard(state, enemyIndex, u);
    }
    helpers.cleanupDeadUnits(state);
  },

  'golden_apple': ({ state, playerIndex, helpers }) => {
    const player = state.players[playerIndex];
    for (let i = 0; i < 2; i++) {
      if (player.deck.length > 0 && player.hand.length < 10) {
        player.hand.push(player.deck.shift()!);
      }
    }
    player.hp = Math.min(player.maxHp, player.hp + 2);
    helpers.emitEffect(state, playerIndex, 'golden_apple', 'heal', [avatarTarget(playerIndex)]);
    helpers.addLog(state, `🍎 ${player.name} จั่ว 2 ใบ และฟื้นฟู +2 HP`);
  },

  '1.7': ({ state, playerIndex, enemyIndex, helpers }) => {
    const targets = allOccupiedSlots(state, enemyIndex);
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, '1.7', 'aoe_blast', targets, avatarTarget(playerIndex));
    }
    for (const u of state.players[enemyIndex].board) {
      if (u) u.hpModifier -= 1;
    }
    helpers.cleanupDeadUnits(state);
    helpers.addLog(state, `✨ การ์ด 1.7 สร้างความเสียหาย 1 หน่วย ให้ยูนิตศัตรูทุกตัว`);
  },

  '2.7': ({ state, playerIndex, targetInstanceId, targetInstanceIds, helpers }) => {
    const player = state.players[playerIndex];
    const ids = resolveTargetIds(targetInstanceId, targetInstanceIds, 2);
    const targets: AbilityEffectTarget[] = [];
    for (const tid of ids) {
      const idx = player.board.findIndex((u) => u && u.instanceId === tid);
      const t = idx >= 0 ? player.board[idx] : null;
      if (t) {
        t.atkModifier += 1;
        t.hpModifier += 1;
        targets.push(slotTarget(playerIndex, idx));
      }
    }
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, '2.7', 'buff', targets, avatarTarget(playerIndex));
    }
  },

  '2.8': ({ state, playerIndex, targetInstanceId, helpers }) => {
    if (!targetInstanceId) return;
    const idx = state.players[playerIndex].board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const t = idx >= 0 ? state.players[playerIndex].board[idx] : null;
    if (t) {
      t.atkModifier += 2;
      helpers.emitEffect(state, playerIndex, '2.8', 'buff', [slotTarget(playerIndex, idx)], avatarTarget(playerIndex));
    }
  },

  '2.9': ({ state, playerIndex, enemyIndex, targetInstanceId, helpers }) => {
    if (!targetInstanceId) return;
    const idx = state.players[playerIndex].board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const t = idx >= 0 ? state.players[playerIndex].board[idx] : null;
    if (t) {
      helpers.emitEffect(
        state,
        playerIndex,
        '2.9',
        'destroy',
        [slotTarget(playerIndex, idx), avatarTarget(enemyIndex)],
        slotTarget(playerIndex, idx)
      );
      destroyUnitOnBoard(state, playerIndex, t);
      helpers.cleanupDeadUnits(state);
      helpers.dealDamageToPlayer(state, enemyIndex, 3);
    }
  },

  '2.12': ({ state, playerIndex, targetInstanceId, helpers }) => {
    if (!targetInstanceId) return;
    const player = state.players[playerIndex];
    const targetIdx = player.board.findIndex((u) => u && u.instanceId === targetInstanceId);
    const target = targetIdx >= 0 ? player.board[targetIdx] : null;
    if (!target) return;
    const inheritMap: Record<string, string> = {
      '2.1': '2.2',
      '2.4': '2.5',
      'treble': 'clef',
      'clef': 'treble',
    };
    const partnerId = inheritMap[target.defId];
    if (partnerId) {
      helpers.emitEffect(state, playerIndex, '2.12', 'arcane', [slotTarget(playerIndex, targetIdx)]);
      const foundIdx = player.deck.findIndex((c) => c.defId === partnerId);
      if (foundIdx !== -1 && player.hand.length < 10) {
        const [found] = player.deck.splice(foundIdx, 1);
        player.hand.push(found);
        helpers.addLog(state, `🔍 การ์ด 2.12 นำ ${CARDS[partnerId].name} จากกองขึ้นมือ`);
      } else {
        helpers.addLog(state, `🔍 การ์ด 2.12 ไม่พบ ${CARDS[partnerId].name} ในกองหรือมือเต็ม`);
      }
    }
  },

  // Deck 3 (Midrange)
  '3.1': ({ state, playerIndex, targetInstanceId, targetInstanceIds, helpers }) => {
    const player = state.players[playerIndex];
    const ids = resolveTargetIds(targetInstanceId, targetInstanceIds, 2);
    let buffed = 0;
    const targets: AbilityEffectTarget[] = [];
    for (const tid of ids) {
      const idx = player.board.findIndex((u) => u && u.instanceId === tid);
      const t = idx >= 0 ? player.board[idx] : null;
      if (t) {
        t.tempAtkBuff += 2;
        t.tempHpBuff = (t.tempHpBuff ?? 0) + 2;
        targets.push(slotTarget(playerIndex, idx));
        buffed++;
      }
    }
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, '3.1', 'buff', targets, avatarTarget(playerIndex));
    }
    helpers.addLog(state, `✨ การ์ด 3.1 มอบ +2/+2 ในเทิร์นนี้ให้ยูนิต ${buffed} ใบ`);
  },

  '3.2': ({ state, playerIndex, targetInstanceId, targetInstanceIds, helpers }) => {
    const ids = resolveTargetIds(targetInstanceId, targetInstanceIds, 2);
    const targets: AbilityEffectTarget[] = [];
    for (const tid of ids) {
      const idx = findUnitSlot(state, playerIndex, tid);
      if (idx !== undefined) targets.push(slotTarget(playerIndex, idx));
    }
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, '3.2', 'arcane', targets, avatarTarget(playerIndex));
    }
    helpers.addLog(state, `🔁 การ์ด 3.2 เรียกใช้ความสามารถเข้าสู่สนามอีกครั้ง (${ids.length} ใบ)`);
    helpers.enqueueUnitOnPlayAbilities(state, playerIndex, ids);
  },

  '3.3': ({ state, playerIndex, helpers }) => {
    const player = state.players[playerIndex];
    const targets = allOccupiedSlots(state, playerIndex);
    for (const u of player.board) {
      if (u) {
        u.ready = true;
      }
    }
    state.turnPhase = 'battle';
    state.endTurnAfterBattle = true;
    if (targets.length > 0) {
      helpers.emitEffect(state, playerIndex, '3.3', 'buff', targets, avatarTarget(playerIndex));
    }
    for (const u of player.board) {
      if (u) {
        BATTLE_START_ABILITIES[u.defId]?.(state, playerIndex, u, helpers.addLog, helpers.emitEffect);
      }
    }
    helpers.addLog(state, `⚡ การ์ด 3.3 มอบสถานะพร้อมให้ยูนิตทุกใบและเปิดเฟสโจมตีอีกครั้ง! (จบเฟสนี้จะจบเทิร์นทันที)`);
  },
};

export const BATTLE_START_ABILITIES: Record<string, BattleStartHandler> = {
  'treble': (state, playerIndex, unit, addLog, emitEffect) => {
    unit.atkModifier += 1;
    addLog(state, `🎼 Treble ได้รับ +1/+0 เมื่อเข้าสู่เฟสโจมตี`);
    const targets: AbilityEffectTarget[] = [];
    const selfSlot = findUnitSlot(state, playerIndex, unit.instanceId);
    if (selfSlot !== undefined) targets.push(slotTarget(playerIndex, selfSlot));
    const board = state.players[playerIndex].board;
    board.forEach((ally, idx) => {
      if (ally && ally.defId === 'clef') {
        ally.atkModifier += 1;
        targets.push(slotTarget(playerIndex, idx));
        addLog(state, `🎼 สืบทอด Clef: Clef ได้รับ +1/+0`);
      }
    });
    if (emitEffect && targets.length > 0) {
      emitEffect(state, playerIndex, unit.defId, 'buff', targets);
    }
  },

  'clef': (state, playerIndex, unit, addLog, emitEffect) => {
    unit.hpModifier += 1;
    addLog(state, `🎼 Clef ได้รับ +0/+1 เมื่อเข้าสู่เฟสโจมตี`);
    const targets: AbilityEffectTarget[] = [];
    const selfSlot = findUnitSlot(state, playerIndex, unit.instanceId);
    if (selfSlot !== undefined) targets.push(slotTarget(playerIndex, selfSlot));
    const board = state.players[playerIndex].board;
    board.forEach((ally, idx) => {
      if (ally && ally.defId === 'treble') {
        ally.hpModifier += 1;
        targets.push(slotTarget(playerIndex, idx));
        addLog(state, `🎼 สืบทอด Treble: Treble ได้รับ +0/+1`);
      }
    });
    if (emitEffect && targets.length > 0) {
      emitEffect(state, playerIndex, unit.defId, 'buff', targets);
    }
  },
};
