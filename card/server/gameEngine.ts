import { CARDS, buildDeck } from '../src/data/cards';
import { getRandomQuestion } from '../src/data/mathQuestions';
import {
  AbilityHelpers,
  BATTLE_START_ABILITIES,
  SPELL_ABILITIES,
  UNIT_ON_PLAY_ABILITIES,
} from './abilities';
import {
  AbilityEffectKind,
  AbilityEffectTarget,
  BoardUnit,
  CardInstance,
  DeckId,
  GameState,
  PendingAbilityState,
  PlayerState,
} from '../src/types/game';
import {
  canUnitDirectAttack,
  getEffectiveManaCost,
  getEffectiveUnit,
  isValidSpellTarget,
  validateCustomCards,
} from '../src/utils/gameRules';

export {
  canUnitDirectAttack,
  getEffectiveManaCost,
  getEffectiveUnit,
  isValidSpellTarget,
  validateCustomCards,
};

export function createInitialPlayer(
  id: string,
  name: string,
  deckId: DeckId,
  index: 0 | 1,
  customCardIds?: string[]
): PlayerState {
  const deck = buildDeck(deckId, `p${index}`, customCardIds);
  const hand = deck.splice(0, 6);
  return {
    id,
    name,
    deckId,
    hp: 10,
    maxHp: 10,
    mana: 1,
    maxMana: 1,
    hand,
    deck,
    graveyard: [],
    board: [null, null, null],
    barrierActive: false,
  };
}

export function createGameState(
  roomId: string,
  p0: { id: string; name: string; deckId: DeckId; customCards?: string[] },
  p1: { id: string; name: string; deckId: DeckId; customCards?: string[] }
): GameState {
  return {
    roomId,
    phase: 'playing',
    turnPhase: 'main1',
    turnNumber: 1,
    activePlayerIndex: 0,
    players: [
      createInitialPlayer(p0.id, p0.name, p0.deckId, 0, p0.customCards),
      createInitialPlayer(p1.id, p1.name, p1.deckId, 1, p1.customCards),
    ],
    fieldZone: null,
    quiz: null,
    recentEffects: [],
    winnerIndex: null,
    logs: [`การดวลเริ่มต้นขึ้น! เทิร์นที่ 1 ของ ${p0.name}`],
  };
}

let effectSeq = 0;

function emitEffect(
  state: GameState,
  playerIndex: 0 | 1,
  defId: string,
  kind: AbilityEffectKind,
  targets: AbilityEffectTarget[],
  source?: AbilityEffectTarget
) {
  effectSeq += 1;
  const event = {
    id: `fx-${Date.now()}-${effectSeq}`,
    ts: Date.now(),
    defId,
    kind,
    playerIndex,
    source,
    targets,
  };
  state.recentEffects = [...(state.recentEffects ?? []), event].slice(-10);
}

function addLog(state: GameState, msg: string) {
  state.logs = [msg, ...state.logs].slice(0, 30);
}

function discardHandCard(state: GameState, playerIndex: 0 | 1, card: CardInstance) {
  const player = state.players[playerIndex];
  if (card.defId === '2.11') {
    const emptySlot = player.board.findIndex((s) => s === null);
    if (emptySlot !== -1) {
      const def = CARDS[card.defId];
      player.board[emptySlot] = {
        instanceId: card.instanceId,
        defId: card.defId,
        ownerIndex: playerIndex,
        baseAtk: def.atk ?? 2,
        baseHp: def.hp ?? 2,
        atkModifier: 0,
        hpModifier: 0,
        ready: true,
        frozenNextTurn: false,
        tempAtkBuff: 0,
        tempKeywords: [],
        grantedKeywords: [],
      };
      addLog(state, `⚡ ${def.name} ถูกทิ้งจึงลงสนามฟรีในช่อง ${emptySlot + 1}!`);
      emitEffect(state, playerIndex, card.defId, 'arcane', [{ zone: 'slot', playerIndex, slotIndex: emptySlot }]);
      return;
    }
  }
  player.graveyard.push(card);
}

function checkWinner(state: GameState) {
  if (state.players[0].hp <= 0) {
    state.players[0].hp = 0;
    state.phase = 'ended';
    state.winnerIndex = 1;
    addLog(state, `🏆 ${state.players[1].name} เป็นฝ่ายชนะ!`);
  } else if (state.players[1].hp <= 0) {
    state.players[1].hp = 0;
    state.phase = 'ended';
    state.winnerIndex = 0;
    addLog(state, `🏆 ${state.players[0].name} เป็นฝ่ายชนะ!`);
  }
}

function dealDamageToPlayer(state: GameState, targetPlayerIndex: 0 | 1, amount: number) {
  const target = state.players[targetPlayerIndex];
  if (target.barrierActive) {
    target.barrierActive = false;
    addLog(state, `🛡️ บาเรียของ ${target.name} ป้องกันความเสียหาย ${amount} หน่วย!`);
    return;
  }
  target.hp = Math.max(0, target.hp - amount);
  addLog(state, `💥 ${target.name} ได้รับความเสียหาย ${amount} หน่วย (เหลือ ${target.hp} HP)`);
  checkWinner(state);
}

function cleanupDeadUnits(state: GameState) {
  for (const pIdx of [0, 1] as const) {
    const player = state.players[pIdx];
    player.board = player.board.map((u) => {
      if (u && getEffectiveUnit(state, pIdx, u).hp <= 0) {
        player.graveyard.push({ instanceId: u.instanceId, defId: u.defId });
        addLog(state, `💀 ${CARDS[u.defId].name} ของ ${player.name} ถูกทำลาย`);
        return null;
      }
      return u;
    });
  }
}

function hasValidTargetForAbility(
  state: GameState,
  playerIndex: 0 | 1,
  needsTarget: PendingAbilityState['needsTarget']
): boolean {
  const player = state.players[playerIndex];
  const enemy = state.players[playerIndex === 0 ? 1 : 0];
  if (needsTarget === 'enemy_unit') return enemy.board.some((u) => u !== null);
  if (needsTarget === 'ally_unit') return player.board.some((u) => u !== null);
  if (needsTarget === 'hand_card') return player.hand.length > 0;
  if (needsTarget === 'hand_unit') return player.hand.some((c) => CARDS[c.defId].type === 'unit');
  if (needsTarget === 'deck_spell') {
    return player.hand.length < 10 && player.deck.some((c) => CARDS[c.defId].type === 'spell');
  }
  return false;
}

const abilityHelpers: AbilityHelpers = {
  addLog,
  cleanupDeadUnits,
  dealDamageToPlayer,
  discardHandCard,
  enqueueUnitOnPlayAbilities,
  emitEffect,
};

function enqueueUnitOnPlayAbilities(state: GameState, playerIndex: 0 | 1, unitIds: string[]) {
  const player = state.players[playerIndex];
  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const queue = [...unitIds];

  while (queue.length > 0) {
    const uid = queue.shift()!;
    const unit = player.board.find((u) => u && u.instanceId === uid);
    if (!unit) continue;

    const def = CARDS[unit.defId];
    const nt = def?.needsTarget;
    if (
      nt &&
      (nt === 'enemy_unit' || nt === 'ally_unit' || nt === 'hand_card' || nt === 'hand_unit' || nt === 'deck_spell')
    ) {
      if (hasValidTargetForAbility(state, playerIndex, nt)) {
        state.pendingAbility = {
          playerIndex,
          unitInstanceId: unit.instanceId,
          unitDefId: unit.defId,
          needsTarget: nt,
          remainingUnitIds: queue,
        };
        return;
      }
      continue;
    }

    UNIT_ON_PLAY_ABILITIES[unit.defId]?.(
      {
        state,
        playerIndex,
        enemyIndex,
        helpers: abilityHelpers,
      },
      unit
    );
  }

  state.pendingAbility = null;
}

export function resolvePendingAbility(
  state: GameState,
  playerIndex: 0 | 1,
  targetInstanceId?: string
): { ok: boolean; error?: string } {
  if (state.phase !== 'playing') return { ok: false, error: 'ไม่สามารถใช้ความสามารถได้ในขณะนี้' };
  if (!state.pendingAbility) return { ok: false, error: 'ไม่มีความสามารถที่รอเลือกเป้าหมาย' };
  if (state.pendingAbility.playerIndex !== playerIndex) return { ok: false, error: 'ไม่ใช่คิวของคุณ' };

  const pending = state.pendingAbility;
  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const unit = state.players[playerIndex].board.find((u) => u && u.instanceId === pending.unitInstanceId);
  const remaining = [...pending.remainingUnitIds];
  state.pendingAbility = null;

  if (unit) {
    UNIT_ON_PLAY_ABILITIES[unit.defId]?.(
      {
        state,
        playerIndex,
        enemyIndex,
        targetInstanceId,
        helpers: abilityHelpers,
      },
      unit
    );
  }

  if (remaining.length > 0) {
    enqueueUnitOnPlayAbilities(state, playerIndex, remaining);
  }
  return { ok: true };
}

export function endTurn(state: GameState, playerIndex: 0 | 1): { ok: boolean; error?: string } {
  if (state.phase !== 'playing') return { ok: false, error: 'ไม่สามารถจบเทิร์นได้ในขณะนี้' };
  if (state.activePlayerIndex !== playerIndex) return { ok: false, error: 'ไม่ใช่เทิร์นของคุณ' };

  // Clear end-of-turn temp buffs on current player's units
  const currentPlayer = state.players[playerIndex];
  for (const u of currentPlayer.board) {
    if (u) {
      u.tempAtkBuff = 0;
      u.tempHpBuff = 0;
      u.tempKeywords = [];
    }
  }
  for (const p of state.players) {
    for (const u of p.board) {
      if (u) u.cannotBlockThisTurn = false;
    }
  }
  state.endTurnAfterBattle = false;
  state.pendingAbility = null;
  cleanupDeadUnits(state);

  const nextIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  state.activePlayerIndex = nextIndex;
  state.turnPhase = 'main1';
  if (nextIndex === 0) {
    state.turnNumber += 1;
  }

  const nextPlayer = state.players[nextIndex];

  // Step 1: Check อิไอ (Iaido) BEFORE refreshing exhausted units
  nextPlayer.board.forEach((u, idx) => {
    if (u && u.defId === '2.3' && u.ready) {
      u.tempAtkBuff += 2;
      u.tempKeywords.push('ฉับพลัน');
      addLog(state, `⚡ อิไอทำงาน! ${CARDS[u.defId].name} ได้รับ +2/+0 และ ฉับพลัน`);
      emitEffect(state, nextIndex, u.defId, 'buff', [{ zone: 'slot', playerIndex: nextIndex, slotIndex: idx }]);
    }
  });

  // Step 2: Refresh exhausted units (unless frozenNextTurn)
  for (const u of nextPlayer.board) {
    if (u) {
      if (u.frozenNextTurn) {
        u.frozenNextTurn = false;
        u.ready = false;
        addLog(state, `❄️ ${CARDS[u.defId].name} ยังคงติดสถานะไม่พร้อม`);
      } else {
        u.ready = true;
      }
    }
  }

  // Step 3: Mana & Draw
  nextPlayer.maxMana = Math.min(5, nextPlayer.maxMana + 1);
  nextPlayer.mana = nextPlayer.maxMana;
  if (nextPlayer.deck.length > 0 && nextPlayer.hand.length < 10) {
    const drawn = nextPlayer.deck.shift()!;
    nextPlayer.hand.push(drawn);
  }

  addLog(state, `🔄 เทิร์นที่ ${state.turnNumber} ของ ${nextPlayer.name} (Mana ${nextPlayer.mana}/${nextPlayer.maxMana})`);
  return { ok: true };
}

/**
 * Advances the active player's turn phase: MAIN 1 → BATTLE → MAIN 2 → (End Phase → next player's MAIN 1).
 * One-way only; every phase must be passed in order.
 */
export function advancePhase(state: GameState, playerIndex: 0 | 1): { ok: boolean; error?: string } {
  if (state.phase !== 'playing') return { ok: false, error: 'ไม่สามารถเปลี่ยนเฟสได้ในขณะนี้' };
  if (state.pendingAbility) return { ok: false, error: 'กรุณาเลือกเป้าหมายความสามารถที่ค้างอยู่ก่อน' };
  if (state.activePlayerIndex !== playerIndex) return { ok: false, error: 'ไม่ใช่เทิร์นของคุณ' };

  const player = state.players[playerIndex];
  if (state.turnPhase === 'main1') {
    state.turnPhase = 'battle';
    addLog(state, `⚔️ ${player.name} เข้าสู่เฟสต่อสู้ (Battle Phase)`);
    for (const u of player.board) {
      if (u) {
        BATTLE_START_ABILITIES[u.defId]?.(state, playerIndex, u, addLog, emitEffect);
      }
    }
    return { ok: true };
  }
  if (state.turnPhase === 'battle') {
    if (state.endTurnAfterBattle) {
      state.endTurnAfterBattle = false;
      return endTurn(state, playerIndex);
    }
    state.turnPhase = 'main2';
    addLog(state, `🔮 ${player.name} เข้าสู่เฟสหลักที่ 2 (Main Phase 2)`);
    return { ok: true };
  }
  // MAIN 2 → End Phase (processed automatically) → next player's turn
  return endTurn(state, playerIndex);
}

export function playCard(
  state: GameState,
  playerIndex: 0 | 1,
  cardInstanceId: string,
  slotIndex?: number,
  targetInstanceId?: string,
  targetInstanceIds?: string[]
): { ok: boolean; error?: string } {
  if (state.phase !== 'playing') return { ok: false, error: 'ไม่สามารถลงการ์ดได้ในขณะนี้' };
  if (state.pendingAbility) return { ok: false, error: 'กรุณาเลือกเป้าหมายความสามารถที่ค้างอยู่ก่อน' };
  if (state.activePlayerIndex !== playerIndex) return { ok: false, error: 'ไม่ใช่เทิร์นของคุณ' };
  if (state.turnPhase === 'battle') return { ok: false, error: 'ลงการ์ดไม่ได้ในเฟสต่อสู้' };

  const player = state.players[playerIndex];
  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;

  const handIdx = player.hand.findIndex((c) => c.instanceId === cardInstanceId);
  if (handIdx === -1) return { ok: false, error: 'ไม่พบการ์ดบนมือ' };

  const card = player.hand[handIdx];
  const def = CARDS[card.defId];
  if (def.main2Only && state.turnPhase !== 'main2') {
    return { ok: false, error: 'การ์ดนี้ใช้ได้เฉพาะใน Main Phase 2 เท่านั้น' };
  }
  const cost = getEffectiveManaCost(state, playerIndex, card);

  if (player.mana < cost) return { ok: false, error: 'Mana ไม่เพียงพอ' };

  if (def.type === 'unit') {
    const targetSlot = slotIndex !== undefined ? slotIndex : player.board.findIndex((s) => s === null);
    if (targetSlot < 0 || targetSlot > 2 || player.board[targetSlot] !== null) {
      return { ok: false, error: 'ช่องยูนิตเต็มหรือไม่ถูกต้อง' };
    }

    player.mana -= cost;
    player.hand.splice(handIdx, 1);

    const newUnit: BoardUnit = {
      instanceId: card.instanceId,
      defId: card.defId,
      ownerIndex: playerIndex,
      baseAtk: def.atk ?? 0,
      baseHp: def.hp ?? 1,
      atkModifier: card.atkBuff ?? 0,
      hpModifier: card.hpBuff ?? 0,
      ready: true,
      frozenNextTurn: false,
      cannotBlockThisTurn: false,
      tempAtkBuff: 0,
      tempHpBuff: 0,
      tempKeywords: [],
      grantedKeywords: [],
    };
    player.board[targetSlot] = newUnit;
    addLog(state, `🃏 ${player.name} ลงยูนิต ${def.name} (ช่อง ${targetSlot + 1})`);

    UNIT_ON_PLAY_ABILITIES[def.id]?.(
      {
        state,
        playerIndex,
        enemyIndex,
        targetInstanceId,
        targetInstanceIds,
        helpers: abilityHelpers,
      },
      newUnit
    );

    return { ok: true };
  }

  if (def.type === 'spell') {
    const targetCheck = isValidSpellTarget(state, playerIndex, def.id, targetInstanceId, targetInstanceIds);
    if (!targetCheck.ok) {
      return { ok: false, error: targetCheck.error };
    }

    player.mana -= cost;
    player.hand.splice(handIdx, 1);
    player.graveyard.push(card);
    addLog(state, `🪄 ${player.name} ร่ายเวท ${def.name}`);

    const resolvedIds = targetCheck.resolvedIds;
    SPELL_ABILITIES[def.id]?.({
      state,
      playerIndex,
      enemyIndex,
      targetInstanceId: resolvedIds?.[0] ?? targetInstanceId,
      targetInstanceIds: resolvedIds ?? targetInstanceIds,
      helpers: abilityHelpers,
    });

    return { ok: true };
  }

  if (def.type === 'field') {
    player.mana -= cost;
    player.hand.splice(handIdx, 1);

    if (!state.fieldZone || state.fieldZone.ownerIndex === playerIndex) {
      if (state.fieldZone) {
        state.players[state.fieldZone.ownerIndex].graveyard.push({
          instanceId: state.fieldZone.instanceId,
          defId: state.fieldZone.defId,
        });
      }
      state.fieldZone = {
        instanceId: card.instanceId,
        defId: card.defId,
        ownerIndex: playerIndex,
      };
      addLog(state, `🏛️ ${player.name} เปิดใช้งานพื้นที่ ${def.name}`);
      emitEffect(state, playerIndex, card.defId, 'field', [{ zone: 'field', playerIndex }], {
        zone: 'avatar',
        playerIndex,
      });
      cleanupDeadUnits(state);
    } else {
      // Speed Duel for opponent's Field Zone!
      state.phase = 'quiz';
      state.quiz = {
        type: 'field_duel',
        question: getRandomQuestion(player.deckId),
        attackerPlayerIndex: playerIndex,
        failedPlayerIndices: [],
        pendingFieldCard: { playerIndex, card },
        expiresAt: Date.now() + 15000,
      };
      addLog(state, `⚔️ Speed Duel แย่งชิง Field Zone! (${def.name})`);
    }
    return { ok: true };
  }

  return { ok: false, error: 'ประเภทการ์ดไม่ถูกต้อง' };
}

export function attackUnit(
  state: GameState,
  playerIndex: 0 | 1,
  attackerInstanceId: string,
  targetInstanceId?: string
): { ok: boolean; error?: string } {
  if (state.phase !== 'playing') return { ok: false, error: 'ไม่สามารถโจมตีได้ในขณะนี้' };
  if (state.pendingAbility) return { ok: false, error: 'กรุณาเลือกเป้าหมายความสามารถที่ค้างอยู่ก่อน' };
  if (state.activePlayerIndex !== playerIndex) return { ok: false, error: 'ไม่ใช่เทิร์นของคุณ' };
  if (state.turnPhase !== 'battle') return { ok: false, error: 'สั่งโจมตีได้เฉพาะในเฟสต่อสู้' };

  const player = state.players[playerIndex];
  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const enemy = state.players[enemyIndex];

  const attacker = player.board.find((u) => u && u.instanceId === attackerInstanceId);
  if (!attacker) return { ok: false, error: 'ไม่พบยูนิตผู้โจมตี' };
  if (!attacker.ready) return { ok: false, error: 'ยูนิตนี้ยังไม่พร้อมโจมตี' };

  const { atk: attackerAtk, keywords: attackerKeywords } = getEffectiveUnit(state, playerIndex, attacker);
  if (attackerAtk <= 0) {
    return { ok: false, error: 'ไม่สามารถโจมตีด้วยพลังโจมตี 0 ได้' };
  }

  // Direct Attack
  if (!targetInstanceId) {
    if (!canUnitDirectAttack(state, playerIndex, attacker)) {
      return { ok: false, error: 'ต้องทำลายยูนิตคู่แข่งให้หมดก่อน (หรือมีคีย์เวิร์ด ฉับพลัน)' };
    }

    attacker.ready = false;
    state.phase = 'quiz';
    state.quiz = {
      type: 'direct_attack',
      question: getRandomQuestion(player.deckId),
      attackerPlayerIndex: playerIndex,
      attackerInstanceId: attacker.instanceId,
      expiresAt: Date.now() + 15000,
    };
    addLog(state, `❓ ${CARDS[attacker.defId].name} โจมตีผู้เล่นโดยตรง! ตอบคำถามภายใน 15 วินาที`);
    return { ok: true };
  }

  // Unit vs Unit Attack
  const target = enemy.board.find((u) => u && u.instanceId === targetInstanceId);
  if (!target) return { ok: false, error: 'ไม่พบยูนิตเป้าหมาย' };

  const { atk: targetAtk, hp: targetHpBefore } = getEffectiveUnit(state, enemyIndex, target);

  attacker.ready = false;
  target.hpModifier -= attackerAtk;

  if (!attackerKeywords.includes('เหนือกว่า')) {
    attacker.hpModifier -= targetAtk;
  } else {
    addLog(state, `🛡️ ${CARDS[attacker.defId].name} ใช้ เหนือกว่า ไม่โดนสวนกลับ!`);
  }

  const targetDestroyed = getEffectiveUnit(state, enemyIndex, target).hp <= 0;
  cleanupDeadUnits(state);

  if (targetDestroyed && attackerKeywords.includes('ทะลวง')) {
    const excess = attackerAtk - targetHpBefore;
    if (excess > 0) {
      state.phase = 'quiz';
      state.quiz = {
        type: 'piercing',
        question: getRandomQuestion(player.deckId),
        attackerPlayerIndex: playerIndex,
        attackerInstanceId: attacker.instanceId,
        piercingDamage: excess,
        expiresAt: Date.now() + 15000,
      };
      addLog(state, `🔱 ทะลวง! ตอบคำถามเพื่อยิงดาเมจส่วนเกิน ${excess} หน่วย`);
    }
  }

  return { ok: true };
}

export function answerQuiz(
  state: GameState,
  playerIndex: 0 | 1,
  choiceIndex: number
): { ok: boolean; correct: boolean; error?: string } {
  if (state.phase !== 'quiz' || !state.quiz) {
    return { ok: false, correct: false, error: 'ไม่มีคำถามที่กำลังรอคำตอบ' };
  }

  const quiz = state.quiz;
  if (
    typeof choiceIndex !== 'number' ||
    !Number.isInteger(choiceIndex) ||
    choiceIndex < 0 ||
    choiceIndex >= quiz.question.choices.length
  ) {
    return { ok: false, correct: false, error: 'ตัวเลือกคำตอบไม่ถูกต้อง' };
  }

  const isCorrect = choiceIndex === quiz.question.correctIndex;

  if (quiz.type === 'direct_attack') {
    if (playerIndex !== quiz.attackerPlayerIndex) return { ok: false, correct: false };
    const attacker = state.players[playerIndex].board.find((u) => u && u.instanceId === quiz.attackerInstanceId);
    const dmg = attacker ? getEffectiveUnit(state, playerIndex, attacker).atk : 0;

    state.quiz = null;
    state.phase = 'playing';

    if (isCorrect && dmg > 0) {
      const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
      addLog(state, `✅ ตอบถูก! โจมตีเข้า HP โดยตรง ${dmg} หน่วย`);
      dealDamageToPlayer(state, enemyIndex, dmg);
    } else {
      addLog(state, `❌ ตอบผิด! การโจมตีกลายเป็นโมฆะ`);
    }
    return { ok: true, correct: isCorrect };
  }

  if (quiz.type === 'piercing') {
    if (playerIndex !== quiz.attackerPlayerIndex) return { ok: false, correct: false };
    const dmg = quiz.piercingDamage ?? 0;

    state.quiz = null;
    state.phase = 'playing';

    if (isCorrect && dmg > 0) {
      const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
      addLog(state, `✅ ตอบถูก! ทะลวงสร้างความเสียหาย ${dmg} หน่วย`);
      dealDamageToPlayer(state, enemyIndex, dmg);
    } else {
      addLog(state, `❌ ตอบผิด! ทะลวงไม่ทำงาน`);
    }
    return { ok: true, correct: isCorrect };
  }

  if (quiz.type === 'field_duel' && quiz.pendingFieldCard) {
    const failed = quiz.failedPlayerIndices ?? [];
    if (failed.includes(playerIndex)) {
      return { ok: false, correct: false };
    }

    if (!isCorrect) {
      const nextFailed: (0 | 1)[] = [...failed, playerIndex];
      quiz.failedPlayerIndices = nextFailed;
      addLog(state, `❌ ${state.players[playerIndex].name} ตอบผิดใน Speed Duel!`);

      // Both players answered wrong -> cancel both new and existing field cards
      if (nextFailed.includes(0) && nextFailed.includes(1)) {
        const pending = quiz.pendingFieldCard;
        state.players[pending.playerIndex].graveyard.push(pending.card);
        if (state.fieldZone) {
          state.players[state.fieldZone.ownerIndex].graveyard.push({
            instanceId: state.fieldZone.instanceId,
            defId: state.fieldZone.defId,
          });
          state.fieldZone = null;
        }
        state.quiz = null;
        state.phase = 'playing';
        addLog(state, `💥 ตอบผิดทั้งคู่! การ์ดพื้นที่เดิมและใบใหม่ถูกยกเลิกทั้งหมด`);
        cleanupDeadUnits(state);
      }
      return { ok: true, correct: false };
    }

    const pending = quiz.pendingFieldCard;
    state.quiz = null;
    state.phase = 'playing';

    if (playerIndex === pending.playerIndex) {
      // Challenger won! Replace field
      if (state.fieldZone) {
        state.players[state.fieldZone.ownerIndex].graveyard.push({
          instanceId: state.fieldZone.instanceId,
          defId: state.fieldZone.defId,
        });
      }
      state.fieldZone = {
        instanceId: pending.card.instanceId,
        defId: pending.card.defId,
        ownerIndex: pending.playerIndex,
      };
      addLog(state, `🏆 ${state.players[playerIndex].name} ชนะ Speed Duel! ยึด Field Zone สำเร็จ`);
      cleanupDeadUnits(state);
    } else {
      // Defender won! Countered
      state.players[pending.playerIndex].graveyard.push(pending.card);
      addLog(state, `🛡️ ${state.players[playerIndex].name} ชนะ Speed Duel! ป้องกัน Field Zone สำเร็จ`);
    }
    return { ok: true, correct: true };
  }

  return { ok: false, correct: false };
}

export function timeoutQuiz(state: GameState, force = false) {
  if (state.phase !== 'quiz' || !state.quiz) return;
  // Ignore premature timeout events caused by client clock skew unless forced by server timer
  if (!force && Date.now() < state.quiz.expiresAt - 500) return;

  const quiz = state.quiz;
  if (quiz.type === 'field_duel' && quiz.pendingFieldCard) {
    state.players[quiz.pendingFieldCard.playerIndex].graveyard.push(quiz.pendingFieldCard.card);
    addLog(state, `⏱️ หมดเวลา Speed Duel! การ์ดพื้นที่ใบใหม่ถูกยกเลิก`);
  } else {
    addLog(state, `⏱️ หมดเวลาตอบคำถาม! การโจมตี/เอฟเฟกต์เป็นโมฆะ`);
  }
  state.quiz = null;
  state.phase = 'playing';
}
