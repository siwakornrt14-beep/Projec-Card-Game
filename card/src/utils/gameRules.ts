import { CARDS, DECK_ARCHETYPE_LABEL } from '../data/cards';
import { BoardUnit, CardDefinition, CardInstance, DeckId, GameState, Keyword } from '../types/game';

export const MAX_DECK_SIZE = 30;
export const MAX_CARD_COPIES = 3;
export const VALID_DECK_IDS: readonly DeckId[] = ['deck1', 'deck2', 'deck3'] as const;

export function isValidDeckId(value: unknown): value is DeckId {
  return value === 'deck1' || value === 'deck2' || value === 'deck3';
}

function getCardDef(defId: string): CardDefinition | undefined {
  if (typeof defId !== 'string' || !Object.prototype.hasOwnProperty.call(CARDS, defId)) {
    return undefined;
  }
  return CARDS[defId];
}

/**
 * Computes effective ATK, HP, and active keywords for a unit on the board,
 * including permanent modifiers, turn-scoped buffs, field auras (`2.10`, `harm`),
 * and inherit board syneries (`2.1` + `2.2`, `2.4` + `2.5`).
 */
export function getEffectiveUnit(
  state: GameState,
  playerIndex: 0 | 1,
  unit: BoardUnit
): { atk: number; hp: number; keywords: Keyword[] } {
  const def = getCardDef(unit.defId);
  let atk = unit.baseAtk + unit.atkModifier + unit.tempAtkBuff;
  let hp = unit.baseHp + unit.hpModifier + (unit.tempHpBuff ?? 0);
  const keywords = new Set<Keyword>([
    ...(def?.keywords ?? []),
    ...unit.tempKeywords,
    ...unit.grantedKeywords,
  ]);

  if (state.fieldZone?.defId === '2.10' && state.fieldZone.ownerIndex === playerIndex) {
    atk += 1;
  }
  if (state.fieldZone?.defId === 'harm' && state.fieldZone.ownerIndex === playerIndex) {
    atk += 1;
    hp += 1;
  }

  const board = state.players[playerIndex].board;
  if (unit.defId === '2.1' && board.some((u) => u && u.defId === '2.2')) {
    atk += 2;
    keywords.add('ทะลวง');
  }
  if (unit.defId === '2.4' && board.some((u) => u && u.defId === '2.5')) {
    keywords.add('เหนือกว่า');
  }

  return { atk: Math.max(0, atk), hp, keywords: Array.from(keywords) };
}

/**
 * Computes effective mana cost for a card in hand, including `manaDiscount`,
 * `library_of_luna` (-1 for ally spells), and `1.2` (+1 for enemy units), clamped >= 0.
 */
export function getEffectiveManaCost(
  state: GameState,
  playerIndex: 0 | 1,
  card: CardInstance
): number {
  const def = getCardDef(card.defId);
  if (!def) return 0;

  let cost = def.manaCost;
  if (card.manaDiscount) {
    cost = Math.max(0, cost - card.manaDiscount);
  }
  if (
    def.type === 'spell' &&
    state.fieldZone?.defId === 'library_of_luna' &&
    state.fieldZone.ownerIndex === playerIndex
  ) {
    cost = Math.max(0, cost - 1);
  }
  if (
    def.type === 'unit' &&
    state.fieldZone?.defId === '1.2' &&
    state.fieldZone.ownerIndex !== playerIndex
  ) {
    cost = cost + 1;
  }
  return Math.max(0, cost);
}

/**
 * Returns whether `unit` can attack the enemy player directly:
 * requires `unit.ready`, effective `atk > 0`, and either `ฉับพลัน`
 * or zero enemy units capable of blocking (`!u.cannotBlockThisTurn`).
 */
export function canUnitDirectAttack(
  state: GameState,
  playerIndex: 0 | 1,
  unit: BoardUnit
): boolean {
  if (!unit.ready) return false;
  const { atk, keywords } = getEffectiveUnit(state, playerIndex, unit);
  if (atk <= 0) return false;
  if (keywords.includes('ฉับพลัน')) return true;

  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const enemyHasBlockingUnits = state.players[enemyIndex].board.some(
    (u) => u !== null && !u.cannotBlockThisTurn
  );
  return !enemyHasBlockingUnits;
}

/**
 * Validates a deck map (`defId -> count`) against the 30-card, max-3-copies,
 * same-archetype rule. Returns `null` if valid, or a localized error message.
 */
export function validateDeckCardsMap(
  deckId: DeckId,
  cards: Record<string, number>
): string | null {
  if (!isValidDeckId(deckId)) {
    return 'ประเภทเด็คไม่ถูกต้อง';
  }
  if (!cards || typeof cards !== 'object' || Array.isArray(cards)) {
    return 'ข้อมูลการ์ดไม่ถูกต้อง';
  }

  let total = 0;
  for (const [defId, qty] of Object.entries(cards)) {
    const def = getCardDef(defId);
    if (!def || def.deckId !== deckId) {
      return `การ์ด ${defId} ไม่อยู่ในสาย ${DECK_ARCHETYPE_LABEL[deckId] ?? deckId}`;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_CARD_COPIES) {
      return `จำนวนการ์ดแต่ละแบบต้องอยู่ระหว่าง 1-${MAX_CARD_COPIES} ใบ`;
    }
    total += qty;
  }

  if (total !== MAX_DECK_SIZE) {
    return `เด็คต้องมีครบ ${MAX_DECK_SIZE} ใบ (ปัจจุบัน ${total} ใบ)`;
  }
  return null;
}

/**
 * Validates a 30-card custom card ID array for multiplayer room creation/joining.
 * Returns a sanitized shallow copy of the array if valid, or `undefined` otherwise.
 */
export function validateCustomCards(
  deckId: DeckId,
  customCards?: string[]
): string[] | undefined {
  if (!isValidDeckId(deckId)) return undefined;
  if (!Array.isArray(customCards) || customCards.length !== MAX_DECK_SIZE) return undefined;

  const counts: Record<string, number> = {};
  for (const id of customCards) {
    const def = getCardDef(id);
    if (!def || def.deckId !== deckId) return undefined;
    counts[id] = (counts[id] ?? 0) + 1;
    if (counts[id] > MAX_CARD_COPIES) return undefined;
  }

  return [...customCards];
}

/**
 * Validates spell target selection before consuming mana or moving cards.
 * Deduplicates `targetInstanceIds` for multi-target spells (`ally_unit_2`)
 * and verifies target ownership/existence/keywords (`ally_inherit_unit`).
 */
export function isValidSpellTarget(
  state: GameState,
  playerIndex: 0 | 1,
  defId: string,
  targetInstanceId?: string,
  targetInstanceIds?: string[]
): { ok: true; resolvedIds?: string[] } | { ok: false; error: string } {
  const def = getCardDef(defId);
  if (!def) {
    return { ok: false, error: 'ไม่พบข้อมูลการ์ด' };
  }
  if (def.type !== 'spell' || !def.needsTarget || def.needsTarget === 'none') {
    return { ok: true };
  }

  const player = state.players[playerIndex];
  const enemyIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const enemy = state.players[enemyIndex];

  switch (def.needsTarget) {
    case 'enemy_unit': {
      const target =
        typeof targetInstanceId === 'string'
          ? enemy.board.find((u) => u !== null && u.instanceId === targetInstanceId)
          : undefined;
      if (!target) {
        return { ok: false, error: 'ไม่พบเป้าหมายยูนิตศัตรูที่ถูกต้อง' };
      }
      return { ok: true, resolvedIds: [target.instanceId] };
    }

    case 'ally_unit': {
      const target =
        typeof targetInstanceId === 'string'
          ? player.board.find((u) => u !== null && u.instanceId === targetInstanceId)
          : undefined;
      if (!target) {
        return { ok: false, error: 'ไม่พบเป้าหมายยูนิตฝ่ายเราที่ถูกต้อง' };
      }
      return { ok: true, resolvedIds: [target.instanceId] };
    }

    case 'ally_inherit_unit': {
      const target =
        typeof targetInstanceId === 'string'
          ? player.board.find((u) => u !== null && u.instanceId === targetInstanceId)
          : undefined;
      if (!target) {
        return { ok: false, error: 'ไม่พบเป้าหมายยูนิตฝ่ายเราที่ถูกต้อง' };
      }
      const { keywords } = getEffectiveUnit(state, playerIndex, target);
      if (!keywords.includes('สืบทอด')) {
        return { ok: false, error: 'ต้องเลือกยูนิตที่มีคีย์เวิร์ด "สืบทอด" เท่านั้น' };
      }
      return { ok: true, resolvedIds: [target.instanceId] };
    }

    case 'ally_unit_2': {
      const rawIds =
        Array.isArray(targetInstanceIds) && targetInstanceIds.length > 0
          ? targetInstanceIds
          : typeof targetInstanceId === 'string'
            ? [targetInstanceId]
            : [];

      const deduped: string[] = [];
      const seen = new Set<string>();
      for (const id of rawIds) {
        if (typeof id !== 'string' || id.length === 0) {
          return { ok: false, error: 'รหัสเป้าหมายยูนิตไม่ถูกต้อง' };
        }
        if (!seen.has(id)) {
          seen.add(id);
          deduped.push(id);
        }
      }

      if (deduped.length === 0) {
        return { ok: false, error: 'กรุณาเลือกยูนิตฝ่ายเราอย่างน้อย 1 เป้าหมาย' };
      }
      if (deduped.length > 2) {
        return { ok: false, error: 'เลือกเป้าหมายได้สูงสุด 2 ใบ' };
      }

      for (const id of deduped) {
        const found = player.board.find((u) => u !== null && u.instanceId === id);
        if (!found) {
          return { ok: false, error: 'ไม่พบเป้าหมายยูนิตฝ่ายเราที่ถูกต้อง' };
        }
      }

      return { ok: true, resolvedIds: deduped };
    }

    case 'hand_card': {
      const card =
        typeof targetInstanceId === 'string'
          ? player.hand.find((c) => c.instanceId === targetInstanceId)
          : undefined;
      if (!card) {
        return { ok: false, error: 'ไม่พบการ์ดบนมือที่เลือก' };
      }
      return { ok: true, resolvedIds: [card.instanceId] };
    }

    case 'hand_unit': {
      const card =
        typeof targetInstanceId === 'string'
          ? player.hand.find(
              (c) => c.instanceId === targetInstanceId && getCardDef(c.defId)?.type === 'unit'
            )
          : undefined;
      if (!card) {
        return { ok: false, error: 'ไม่พบยูนิตบนมือที่เลือก' };
      }
      return { ok: true, resolvedIds: [card.instanceId] };
    }

    case 'deck_spell': {
      const card =
        typeof targetInstanceId === 'string'
          ? player.deck.find(
              (c) => c.instanceId === targetInstanceId && getCardDef(c.defId)?.type === 'spell'
            )
          : undefined;
      if (!card) {
        return { ok: false, error: 'ไม่พบการ์ดเวทในกองการ์ดที่เลือก' };
      }
      return { ok: true, resolvedIds: [card.instanceId] };
    }
  }
}
