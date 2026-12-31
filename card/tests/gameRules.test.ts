import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, DEFAULT_DECK_1_COUNTS, DEFAULT_DECK_2_COUNTS, DEFAULT_DECK_3_COUNTS } from '../src/data/cards';
import { BoardUnit, CardInstance, GameState, PlayerState } from '../src/types/game';
import {
  canUnitDirectAttack,
  getEffectiveManaCost,
  getEffectiveUnit,
  isValidSpellTarget,
  validateCustomCards,
  validateDeckCardsMap,
} from '../src/utils/gameRules';
import { flattenDeckCards } from '../src/utils/deckStorage';

function makePlayer(id: string): PlayerState {
  return {
    id,
    name: id,
    deckId: 'deck1',
    hp: 10,
    maxHp: 10,
    mana: 5,
    maxMana: 5,
    hand: [],
    deck: [],
    graveyard: [],
    board: [null, null, null],
    barrierActive: false,
  };
}

function makeState(): GameState {
  return {
    roomId: 'TEST',
    phase: 'playing',
    turnPhase: 'main1',
    turnNumber: 1,
    activePlayerIndex: 0,
    players: [makePlayer('p0'), makePlayer('p1')],
    fieldZone: null,
    quiz: null,
    pendingAbility: null,
    endTurnAfterBattle: false,
    winnerIndex: null,
    logs: [],
  };
}

function makeUnit(
  defId: string,
  ownerIndex: 0 | 1,
  overrides: Partial<BoardUnit> = {}
): BoardUnit {
  const def = CARDS[defId];
  return {
    instanceId: `${ownerIndex}-${defId}-${Math.random().toString(36).slice(2, 6)}`,
    defId,
    ownerIndex,
    baseAtk: def?.atk ?? 2,
    baseHp: def?.hp ?? 2,
    atkModifier: 0,
    hpModifier: 0,
    ready: true,
    frozenNextTurn: false,
    cannotBlockThisTurn: false,
    tempAtkBuff: 0,
    tempHpBuff: 0,
    tempKeywords: [],
    grantedKeywords: [],
    ...overrides,
  };
}

describe('gameRules', () => {
  describe('getEffectiveUnit', () => {
    it('applies H.A.R.M (+1/+1), tempHpBuff, and 2.10 (+1/+0) only to owning player', () => {
      const state = makeState();
      const ally = makeUnit('treble', 0, { tempAtkBuff: 1, tempHpBuff: 2 });
      const enemy = makeUnit('treble', 1);
      state.players[0].board[0] = ally;
      state.players[1].board[0] = enemy;

      state.fieldZone = { instanceId: 'f1', defId: 'harm', ownerIndex: 0 };
      const allyWithHarm = getEffectiveUnit(state, 0, ally);
      const enemyWithHarm = getEffectiveUnit(state, 1, enemy);
      assert.equal(allyWithHarm.atk, 4); // 2 base + 1 temp + 1 H.A.R.M
      assert.equal(allyWithHarm.hp, 5); // 2 base + 2 tempHp + 1 H.A.R.M
      assert.equal(enemyWithHarm.atk, 2);
      assert.equal(enemyWithHarm.hp, 2);

      state.fieldZone = { instanceId: 'f2', defId: '2.10', ownerIndex: 0 };
      const allyWith210 = getEffectiveUnit(state, 0, ally);
      assert.equal(allyWith210.atk, 4); // 2 base + 1 temp + 1 field 2.10
      assert.equal(allyWith210.hp, 4); // 2 base + 2 tempHp
    });

    it('applies inherit synergies for 2.1+2.2 and 2.4+2.5 and clamps negative ATK to 0', () => {
      const state = makeState();
      const u21 = makeUnit('2.1', 0);
      const u22 = makeUnit('2.2', 0);
      const u24 = makeUnit('2.4', 0);
      state.players[0].board = [u21, u22, u24];

      const eff21 = getEffectiveUnit(state, 0, u21);
      assert.equal(eff21.atk, 3); // 1 + 2 inherit
      assert.ok(eff21.keywords.includes('ทะลวง'));

      let eff24 = getEffectiveUnit(state, 0, u24);
      assert.ok(!eff24.keywords.includes('เหนือกว่า'));

      state.players[0].board[1] = makeUnit('2.5', 0);
      eff24 = getEffectiveUnit(state, 0, u24);
      assert.ok(eff24.keywords.includes('เหนือกว่า'));

      const debuffed = makeUnit('1.4', 0, { atkModifier: -5 });
      assert.equal(getEffectiveUnit(state, 0, debuffed).atk, 0);
    });
  });

  describe('getEffectiveManaCost', () => {
    it('applies manaDiscount, library_of_luna, 1.2, clamps >= 0, and handles hidden safely', () => {
      const state = makeState();
      const spell: CardInstance = { instanceId: 's1', defId: 'mana_missile', manaDiscount: 1 };
      const cheapSpell: CardInstance = { instanceId: 's2', defId: '2.12', manaDiscount: 5 };
      const unit: CardInstance = { instanceId: 'u1', defId: '1.4' };
      const hidden: CardInstance = { instanceId: 'h1', defId: 'hidden' };

      assert.equal(getEffectiveManaCost(state, 0, spell), 1); // 2 - 1
      assert.equal(getEffectiveManaCost(state, 0, cheapSpell), 0); // clamped >= 0
      assert.equal(getEffectiveManaCost(state, 0, hidden), 0); // safe hidden handling

      state.fieldZone = { instanceId: 'fl', defId: 'library_of_luna', ownerIndex: 0 };
      assert.equal(getEffectiveManaCost(state, 0, spell), 0); // 2 - 1 discount - 1 luna
      assert.equal(getEffectiveManaCost(state, 0, unit), 1); // luna only affects spells
      assert.equal(getEffectiveManaCost(state, 1, { instanceId: 's3', defId: 'mana_missile' }), 2);

      state.fieldZone = { instanceId: 'f12', defId: '1.2', ownerIndex: 0 };
      assert.equal(getEffectiveManaCost(state, 0, unit), 1); // owner unaffected
      assert.equal(getEffectiveManaCost(state, 1, unit), 2); // opponent unit +1
      assert.equal(getEffectiveManaCost(state, 1, { instanceId: 's4', defId: 'mana_missile' }), 2); // opponent spell unaffected
    });
  });

  describe('canUnitDirectAttack', () => {
    it('allows direct attack when enemy only has cannotBlockThisTurn units and blocks 0-ATK', () => {
      const state = makeState();
      const attacker = makeUnit('1.5', 0);
      const zeroAtk = makeUnit('1.6', 0);
      const normalEnemy = makeUnit('1.3', 1, { cannotBlockThisTurn: false });
      const cannotBlockEnemy = makeUnit('1.3', 1, { cannotBlockThisTurn: true });

      state.players[0].board[0] = attacker;
      state.players[0].board[1] = zeroAtk;
      state.players[1].board[0] = normalEnemy;

      assert.equal(canUnitDirectAttack(state, 0, attacker), false);
      assert.equal(canUnitDirectAttack(state, 0, zeroAtk), false);

      // With keyword ฉับพลัน, bypasses blocking units
      const rushAttacker = makeUnit('1.5', 0, { grantedKeywords: ['ฉับพลัน'] });
      assert.equal(canUnitDirectAttack(state, 0, rushAttacker), true);

      // Enemy only has cannotBlockThisTurn (Rest) -> direct attack allowed (B2)
      state.players[1].board[0] = cannotBlockEnemy;
      assert.equal(canUnitDirectAttack(state, 0, attacker), true);
      // 0-ATK still blocked (B7)
      assert.equal(canUnitDirectAttack(state, 0, zeroAtk), false);
      // Not ready -> blocked
      assert.equal(canUnitDirectAttack(state, 0, makeUnit('1.5', 0, { ready: false })), false);
    });
  });

  describe('isValidSpellTarget', () => {
    it('validates ally_inherit_unit (2.12) and ally_unit_2 deduplication cleanly', () => {
      const state = makeState();
      const inheritAlly = makeUnit('treble', 0, { instanceId: 'ally-treble' });
      const plainAlly = makeUnit('beat', 0, { instanceId: 'ally-beat' });
      const inheritEnemy = makeUnit('2.1', 1, { instanceId: 'enemy-21' });

      state.players[0].board = [inheritAlly, plainAlly, null];
      state.players[1].board = [inheritEnemy, null, null];

      // ally_inherit_unit accepts ally with สืบทอด, rejects others
      const okInherit = isValidSpellTarget(state, 0, '2.12', 'ally-treble');
      assert.equal(okInherit.ok, true);
      assert.equal(isValidSpellTarget(state, 0, '2.12', 'ally-beat').ok, false);
      assert.equal(isValidSpellTarget(state, 0, '2.12', 'enemy-21').ok, false);
      assert.equal(isValidSpellTarget(state, 0, '2.12', undefined).ok, false);

      // ally_unit_2 deduplicates IDs and validates count/ownership
      const deduped = isValidSpellTarget(state, 0, '3.1', undefined, ['ally-treble', 'ally-treble']);
      assert.equal(deduped.ok, true);
      if (deduped.ok) {
        assert.deepEqual(deduped.resolvedIds, ['ally-treble']);
      }

      const twoTargets = isValidSpellTarget(state, 0, '3.1', undefined, ['ally-treble', 'ally-beat']);
      assert.equal(twoTargets.ok, true);
      if (twoTargets.ok) {
        assert.deepEqual(twoTargets.resolvedIds, ['ally-treble', 'ally-beat']);
      }

      assert.equal(isValidSpellTarget(state, 0, '3.1', undefined, []).ok, false);
      assert.equal(isValidSpellTarget(state, 0, '3.1', undefined, ['ally-treble', 'enemy-21']).ok, false);
      assert.equal(
        isValidSpellTarget(state, 0, '3.1', undefined, ['ally-treble', 'ally-beat', 'extra']).ok,
        false
      );
      assert.equal(isValidSpellTarget(state, 0, 'mana_missile', 'ally-treble').ok, false);
      assert.equal(isValidSpellTarget(state, 0, 'mana_missile', 'enemy-21').ok, true);
    });
  });

  describe('validateDeckCardsMap & validateCustomCards', () => {
    it('accepts valid 30-card decks across deck1/deck2/deck3 and rejects invalid ones', () => {
      assert.equal(validateDeckCardsMap('deck1', DEFAULT_DECK_1_COUNTS), null);
      assert.equal(validateDeckCardsMap('deck2', DEFAULT_DECK_2_COUNTS), null);
      assert.equal(validateDeckCardsMap('deck3', DEFAULT_DECK_3_COUNTS), null);

      const flat1 = flattenDeckCards(DEFAULT_DECK_1_COUNTS);
      const flat3 = flattenDeckCards(DEFAULT_DECK_3_COUNTS);
      assert.equal(validateCustomCards('deck1', flat1)?.length, 30);
      assert.equal(validateCustomCards('deck3', flat3)?.length, 30);

      // Cross-archetype rejection
      assert.notEqual(validateDeckCardsMap('deck1', DEFAULT_DECK_3_COUNTS), null);
      assert.equal(validateCustomCards('deck1', flat3), undefined);

      // >3 copies rejection
      const tooManyCopies = { ...DEFAULT_DECK_3_COUNTS, quaver: 4, treble: 2 };
      assert.notEqual(validateDeckCardsMap('deck3', tooManyCopies), null);
      assert.equal(validateCustomCards('deck3', flattenDeckCards(tooManyCopies)), undefined);

      // Wrong total count rejection
      const shortDeck = { ...DEFAULT_DECK_3_COUNTS, quaver: 2 };
      assert.notEqual(validateDeckCardsMap('deck3', shortDeck), null);
      assert.equal(validateCustomCards('deck3', flattenDeckCards(shortDeck)), undefined);

      // Invalid deckId
      assert.notEqual(validateDeckCardsMap('deck99' as 'deck1', DEFAULT_DECK_1_COUNTS), null);
      assert.equal(validateCustomCards('deck99' as 'deck1', flat1), undefined);
    });
  });
});
