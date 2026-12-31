import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../src/data/cards';
import { BoardUnit, CardInstance, GameState } from '../src/types/game';
import {
  advancePhase,
  answerQuiz,
  attackUnit,
  createGameState,
  getEffectiveUnit,
  playCard,
  resolvePendingAbility,
  timeoutQuiz,
} from '../server/gameEngine';

function makeUnit(
  defId: string,
  ownerIndex: 0 | 1,
  instanceId: string,
  overrides: Partial<BoardUnit> = {}
): BoardUnit {
  const def = CARDS[defId];
  return {
    instanceId,
    defId,
    ownerIndex,
    baseAtk: def.atk ?? 1,
    baseHp: def.hp ?? 1,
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

function makeCard(defId: string, instanceId: string): CardInstance {
  return { instanceId, defId };
}

function setupGame(deck0: 'deck1' | 'deck2' | 'deck3' = 'deck3', deck1: 'deck1' | 'deck2' | 'deck3' = 'deck1'): GameState {
  const state = createGameState(
    'TEST',
    { id: 's0', name: 'Alice', deckId: deck0 },
    { id: 's1', name: 'Bob', deckId: deck1 }
  );
  state.players[0].mana = 10;
  state.players[0].maxMana = 10;
  state.players[1].mana = 10;
  state.players[1].maxMana = 10;
  state.players[0].hand = [];
  state.players[1].hand = [];
  return state;
}

describe('gameEngine', () => {
  describe('B1: H.A.R.M & tempHpBuff in combat, piercing, lethal spells/units, and field cleanup', () => {
    it('accounts for H.A.R.M and tempHpBuff (3.1) in piercing destruction and excess damage', () => {
      const state = setupGame('deck2', 'deck3');
      // Enemy has H.A.R.M (+1/+1) and a unit (base 2/2 -> 3/3) buffed by tempHpBuff +2 -> 3/5
      state.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 1 };
      const defender = makeUnit('treble', 1, 'e-treble', { tempHpBuff: 2 });
      state.players[1].board[0] = defender;

      // Attacker has 4 ATK and ทะลวง (cannot kill 5 eff HP)
      const weakPiercer = makeUnit('2.2', 0, 'a-22-weak', { atkModifier: 1 }); // 3 + 1 = 4 ATK
      state.players[0].board[0] = weakPiercer;

      // Strong piercer has 7 ATK (kills 5 eff HP with 2 excess)
      const strongPiercer = makeUnit('2.2', 0, 'a-22-strong', { atkModifier: 4 }); // 3 + 4 = 7 ATK
      state.players[0].board[1] = strongPiercer;

      state.turnPhase = 'battle';
      const r1 = attackUnit(state, 0, 'a-22-weak', 'e-treble');
      assert.equal(r1.ok, true);
      assert.equal(state.phase, 'playing'); // target survived at 1 eff HP -> no piercing quiz
      assert.equal(state.players[1].board[0] !== null, true);

      // Reset defender HP to full eff 5 (base 2 + tempHp 2 + harm 1) and test strong piercer
      defender.hpModifier = 0;
      const r2 = attackUnit(state, 0, 'a-22-strong', 'e-treble');
      assert.equal(r2.ok, true);
      assert.equal(state.players[1].board[0], null);
      assert.equal(state.phase, 'quiz');
      assert.equal(state.quiz?.type, 'piercing');
      assert.equal(state.quiz?.piercingDamage, 2); // 7 ATK - 5 eff HP = 2
    });

    it('1.5, wiper, and 2.9 reliably destroy units even when H.A.R.M (+1 HP) is active', () => {
      // 1.5 destroys enemy unit under enemy H.A.R.M
      const s1 = setupGame('deck1', 'deck3');
      s1.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 1 };
      s1.players[1].board[0] = makeUnit('treble', 1, 'e-1');
      s1.players[0].hand = [makeCard('1.5', 'h-15')];
      assert.equal(playCard(s1, 0, 'h-15', 0, 'e-1').ok, true);
      assert.equal(s1.players[1].board[0], null);
      assert.ok(s1.players[1].graveyard.some((c) => c.instanceId === 'e-1'));

      // wiper destroys all enemy units under enemy H.A.R.M
      const s2 = setupGame('deck1', 'deck3');
      s2.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 1 };
      s2.players[1].board = [makeUnit('treble', 1, 'e-a'), makeUnit('beat', 1, 'e-b'), null];
      s2.players[0].hand = [makeCard('wiper', 'h-wiper')];
      assert.equal(playCard(s2, 0, 'h-wiper').ok, true);
      assert.deepEqual(s2.players[1].board, [null, null, null]);
      assert.equal(s2.players[1].graveyard.length, 2);

      // 2.9 destroys ally unit under ally H.A.R.M AND deals 3 HP damage to enemy
      const s3 = setupGame('deck2', 'deck1');
      s3.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 0 };
      s3.players[0].board[0] = makeUnit('2.1', 0, 'a-sac');
      s3.players[0].hand = [makeCard('2.9', 'h-29')];
      assert.equal(playCard(s3, 0, 'h-29', undefined, 'a-sac').ok, true);
      assert.equal(s3.players[0].board[0], null);
      assert.ok(s3.players[0].graveyard.some((c) => c.instanceId === 'a-sac'));
      assert.equal(s3.players[1].hp, 7);
    });

    it('cleans up units that drop to <= 0 HP immediately when H.A.R.M is replaced', () => {
      const state = setupGame('deck3', 'deck1');
      state.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 0 };
      // Unit has base 2 HP and -2 hpModifier, surviving at 1 HP only because of H.A.R.M
      const fragile = makeUnit('treble', 0, 'a-fragile', { hpModifier: -2 });
      state.players[0].board[0] = fragile;
      assert.equal(getEffectiveUnit(state, 0, fragile).hp, 1);

      state.players[0].hand = [makeCard('library_of_luna', 'h-luna')];
      const res = playCard(state, 0, 'h-luna');
      assert.equal(res.ok, true);
      assert.equal(state.fieldZone?.defId, 'library_of_luna');
      assert.equal(state.players[0].board[0], null);
      assert.ok(state.players[0].graveyard.some((c) => c.instanceId === 'a-fragile'));
    });
  });

  describe('B2: Rest (cannotBlockThisTurn) allows direct attack', () => {
    it('allows direct attack when opponent only has units with cannotBlockThisTurn = true', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].board[0] = makeUnit('beat', 0, 'a-beat'); // no ฉับพลัน
      state.players[1].board[0] = makeUnit('1.6', 1, 'e-16');
      state.players[0].hand = [makeCard('rest', 'h-rest')];

      assert.equal(playCard(state, 0, 'h-rest', 1, 'e-16').ok, true);
      assert.equal(state.players[1].board[0]?.cannotBlockThisTurn, true);

      assert.equal(advancePhase(state, 0).ok, true); // main1 -> battle
      const atkRes = attackUnit(state, 0, 'a-beat');
      assert.equal(atkRes.ok, true);
      assert.equal(state.phase, 'quiz');
      assert.equal(state.quiz?.type, 'direct_attack');

      const ansRes = answerQuiz(state, 0, state.quiz!.question.correctIndex);
      assert.equal(ansRes.ok, true);
      assert.equal(ansRes.correct, true);
      assert.equal(state.players[1].hp, 7);
    });
  });

  describe('B4: 1.3 pendingAbility cancel & full-hand skip', () => {
    it('leaves deck untouched when resolvePendingAbility is called with undefined targetInstanceId', () => {
      const state = setupGame('deck1', 'deck1');
      state.players[0].board[0] = makeUnit('1.3', 0, 'a-13');
      state.players[0].deck = [makeCard('mana_missile', 'd-spell'), makeCard('1.4', 'd-unit')];
      state.players[0].hand = [makeCard('3.2', 'h-32')];

      const playRes = playCard(state, 0, 'h-32', undefined, undefined, ['a-13']);
      assert.equal(playRes.ok, true);
      assert.equal(state.pendingAbility?.unitDefId, '1.3');
      assert.equal(state.pendingAbility?.needsTarget, 'deck_spell');

      const deckLenBefore = state.players[0].deck.length;
      const handLenBefore = state.players[0].hand.length;
      const resolveRes = resolvePendingAbility(state, 0, undefined);
      assert.equal(resolveRes.ok, true);
      assert.equal(state.pendingAbility, null);
      assert.equal(state.players[0].deck.length, deckLenBefore);
      assert.equal(state.players[0].hand.length, handLenBefore);
    });

    it('skips 1.3 pendingAbility when player hand already has 10 cards', () => {
      const state = setupGame('deck1', 'deck1');
      state.players[0].board[0] = makeUnit('1.3', 0, 'a-13');
      state.players[0].deck = [makeCard('mana_missile', 'd-spell')];
      // 11 cards? No, max hand is 10; put 3.2 + 10 others? Playing 3.2 removes 1 card from hand.
      // So test direct 1.3 summon or check 10 cards remaining after summon:
      // Actually if player has 10 cards in hand and we check enqueue via 3.2?
      // Wait: playing 3.2 consumes 3.2 leaving 9 cards, so test 1.3 queued as 2nd unit or direct play?
      //Wait: if player has 10 cards on hand, can't play a card without dropping to 9! Wait: if hand has 10 cards AND 1.3 is summoned? No, if hand has 10 cards and 1.3 is played, hand becomes 9 (<10).
      // How can hand.length === 10 when 1.3 triggers? When 3.2 triggers a prior ability that draws? E.g., 1.3 #1 draws to 10, then 1.3 #2 is skipped!
      const u13a = makeUnit('1.3', 0, 'a-13-a');
      const u13b = makeUnit('1.3', 0, 'a-13-b');
      state.players[0].board = [u13a, u13b, null];
      state.players[0].deck = [makeCard('mana_missile', 'd-sp-1'), makeCard('golden_apple', 'd-sp-2')];
      state.players[0].hand = Array.from({ length: 10 }, (_, i) => makeCard('1.4', `filler-${i}`));
      state.players[0].hand[0] = makeCard('3.2', 'h-32'); // 10 cards total -> after casting 3.2, 9 cards

      assert.equal(playCard(state, 0, 'h-32', undefined, undefined, ['a-13-a', 'a-13-b']).ok, true);
      assert.equal(state.pendingAbility?.unitInstanceId, 'a-13-a');
      assert.equal(resolvePendingAbility(state, 0, 'd-sp-1').ok, true); // draws 1 -> hand.length is now 10!
      assert.equal(state.players[0].hand.length, 10);
      assert.equal(state.pendingAbility, null); // a-13-b skipped because hand.length === 10
    });
  });

  describe('B5: 2.6 (Lumina) counts board + hand sacrifices to unlock เหนือกว่า', () => {
    it('grants ทะลวง, ฉับพลัน, and เหนือกว่า when 2 board allies + >=1 hand cards are sacrificed', () => {
      const state = setupGame('deck2', 'deck1');
      state.players[0].board = [
        makeUnit('2.1', 0, 'a-1'),
        makeUnit('2.4', 0, 'a-2'),
        null,
      ];
      state.players[0].hand = [makeCard('2.6', 'h-26'), makeCard('2.7', 'h-discard')];

      const res = playCard(state, 0, 'h-26', 2);
      assert.equal(res.ok, true);
      const lumina = state.players[0].board[2];
      assert.ok(lumina);
      assert.equal(state.players[0].board[0], null);
      assert.equal(state.players[0].board[1], null);
      assert.equal(state.players[0].hand.length, 0);
      assert.ok(lumina.grantedKeywords.includes('ทะลวง'));
      assert.ok(lumina.grantedKeywords.includes('ฉับพลัน'));
      assert.ok(lumina.grantedKeywords.includes('เหนือกว่า'));
    });
  });

  describe('B6: 3.2 targeting 1.4/1.5/penny/rest/quaver queues and resolves pendingAbility', () => {
    it('queues and resolves pendingAbility across multiple unit on-play targets', () => {
      const state = setupGame('deck3', 'deck1');
      const u14 = makeUnit('1.4', 0, 'a-14');
      const u15 = makeUnit('1.5', 0, 'a-15');
      const uPenny = makeUnit('penny', 0, 'a-penny');
      const uRest = makeUnit('rest', 0, 'a-rest');
      const uQuaver = makeUnit('quaver', 0, 'a-quaver');
      state.players[0].board = [u14, u15, uPenny];
      state.players[1].board = [makeUnit('beat', 1, 'e-1'), makeUnit('beat', 1, 'e-2'), null];
      state.players[0].hand = [makeCard('3.2', 'h-32-a'), makeCard('3.2', 'h-32-b'), makeCard('treble', 'h-treble')];

      // 3.2 on [1.4, penny]
      assert.equal(playCard(state, 0, 'h-32-a', undefined, undefined, ['a-14', 'a-penny']).ok, true);
      assert.equal(state.pendingAbility?.unitDefId, '1.4');
      assert.equal(resolvePendingAbility(state, 0, 'e-1').ok, true);
      assert.equal(state.players[1].board[0]?.frozenNextTurn, true);

      assert.equal(state.pendingAbility?.unitDefId, 'penny');
      assert.equal(resolvePendingAbility(state, 0, 'e-2').ok, true);
      assert.equal(state.players[1].board[1]?.atkModifier, -2);
      assert.equal((state as GameState).pendingAbility, null);

      // 3.2 on [1.5] kills e-2
      assert.equal(playCard(state, 0, 'h-32-b', undefined, undefined, ['a-15']).ok, true);
      assert.equal((state as GameState).pendingAbility?.unitDefId, '1.5');
      assert.equal(resolvePendingAbility(state, 0, 'e-2').ok, true);
      assert.equal(state.players[1].board[1], null);

      // 3.2 on [rest, quaver]
      state.players[0].board = [uRest, uQuaver, null];
      state.players[0].hand.push(makeCard('3.2', 'h-32-c'));
      assert.equal(playCard(state, 0, 'h-32-c', undefined, undefined, ['a-rest', 'a-quaver']).ok, true);
      assert.equal((state as GameState).pendingAbility?.unitDefId, 'rest');
      assert.equal(resolvePendingAbility(state, 0, 'e-1').ok, true);
      assert.equal(state.players[1].board[0]?.cannotBlockThisTurn, true);

      assert.equal((state as GameState).pendingAbility?.unitDefId, 'quaver');
      assert.equal(resolvePendingAbility(state, 0, 'h-treble').ok, true);
      const buffedHand = state.players[0].hand.find((c) => c.instanceId === 'h-treble');
      assert.equal(buffedHand?.atkBuff, 1);
      assert.equal(buffedHand?.hpBuff, 1);
      assert.equal((state as GameState).pendingAbility, null);
    });
  });

  describe('B7: Server spell validation, deduplication, pendingAbility lock, and 0-ATK guard', () => {
    it('rejects targeted spells with invalid/missing targets without spending mana or card', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].mana = 10;
      state.players[0].board[0] = makeUnit('beat', 0, 'a-beat'); // no สืบทอด
      state.players[0].hand = [
        makeCard('2.9', 'c-29'),
        makeCard('2.12', 'c-212'),
        makeCard('mana_missile', 'c-mm'),
        makeCard('3.1', 'c-31'),
      ];

      assert.equal(playCard(state, 0, 'c-29', undefined, 'nonexistent').ok, false);
      assert.equal(playCard(state, 0, 'c-212', undefined, 'a-beat').ok, false);
      assert.equal(playCard(state, 0, 'c-mm', undefined, undefined).ok, false);
      assert.equal(playCard(state, 0, 'c-31', undefined, undefined, []).ok, false);

      assert.equal(state.players[0].mana, 10);
      assert.equal(state.players[0].hand.length, 4);
    });

    it('deduplicates targetInstanceIds so duplicate [id, id] applies effect once', () => {
      const state = setupGame('deck3', 'deck1');
      const ally = makeUnit('1.4', 0, 'a-14');
      state.players[0].board[0] = ally;
      state.players[1].board[0] = makeUnit('beat', 1, 'e-beat');
      state.players[0].hand = [makeCard('3.1', 'c-31'), makeCard('2.7', 'c-27'), makeCard('3.2', 'c-32')];

      assert.equal(playCard(state, 0, 'c-31', undefined, undefined, ['a-14', 'a-14']).ok, true);
      assert.equal(ally.tempAtkBuff, 2);
      assert.equal(ally.tempHpBuff, 2);

      assert.equal(playCard(state, 0, 'c-27', undefined, undefined, ['a-14', 'a-14']).ok, true);
      assert.equal(ally.atkModifier, 1);
      assert.equal(ally.hpModifier, 1);

      assert.equal(playCard(state, 0, 'c-32', undefined, undefined, ['a-14', 'a-14']).ok, true);
      assert.equal(state.pendingAbility?.remainingUnitIds.length, 0);
    });

    it('blocks advancePhase and attackUnit while pendingAbility is active', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].board[0] = makeUnit('1.4', 0, 'a-14');
      state.players[1].board[0] = makeUnit('beat', 1, 'e-beat');
      state.players[0].hand = [makeCard('3.2', 'c-32')];

      assert.equal(playCard(state, 0, 'c-32', undefined, undefined, ['a-14']).ok, true);
      assert.ok(state.pendingAbility);
      assert.equal(advancePhase(state, 0).ok, false);
      assert.equal(attackUnit(state, 0, 'a-14', 'e-beat').ok, false);
    });

    it('blocks 0-ATK units from calling attackUnit', () => {
      const state = setupGame('deck1', 'deck3');
      state.players[0].board[0] = makeUnit('1.6', 0, 'a-16'); // 0/4
      state.players[0].board[1] = makeUnit('2.3', 0, 'a-23'); // 0/3 unbuffed
      state.players[0].board[2] = makeUnit('1.5', 0, 'a-debuffed', { atkModifier: -3 }); // 0 eff ATK
      state.turnPhase = 'battle';

      assert.equal(attackUnit(state, 0, 'a-16').ok, false);
      assert.equal(attackUnit(state, 0, 'a-23').ok, false);
      assert.equal(attackUnit(state, 0, 'a-debuffed').ok, false);
    });
  });

  describe('B8: answerQuiz validation, field_duel both-wrong cleanup, and timeoutQuiz', () => {
    it('rejects out-of-range and non-integer choiceIndex in answerQuiz', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].board[0] = makeUnit('beat', 0, 'a-beat');
      state.turnPhase = 'battle';
      assert.equal(attackUnit(state, 0, 'a-beat').ok, true);

      assert.equal(answerQuiz(state, 0, -1).ok, false);
      assert.equal(answerQuiz(state, 0, 4).ok, false);
      assert.equal(answerQuiz(state, 0, 1.5).ok, false);
      assert.equal(answerQuiz(state, 0, Number.NaN).ok, false);
      assert.equal(state.phase, 'quiz');
    });

    it('clears fieldZone and cleans up dead units when both players answer wrong in field_duel', () => {
      const state = setupGame('deck3', 'deck1');
      state.fieldZone = { instanceId: 'f-harm', defId: 'harm', ownerIndex: 0 };
      state.players[0].board[0] = makeUnit('treble', 0, 'a-fragile', { hpModifier: -2 });
      state.players[1].hand = [makeCard('library_of_luna', 'e-luna')];

      state.activePlayerIndex = 1;
      assert.equal(playCard(state, 1, 'e-luna').ok, true);
      assert.equal(state.phase, 'quiz');
      assert.equal(state.quiz?.type, 'field_duel');

      const correct = state.quiz!.question.correctIndex;
      const wrong = (correct + 1) % 4;
      assert.equal(answerQuiz(state, 0, wrong).ok, true);
      assert.equal(state.phase, 'quiz'); // still waiting for player 1
      assert.equal(answerQuiz(state, 1, wrong).ok, true);

      assert.equal(state.phase, 'playing');
      assert.equal(state.quiz, null);
      assert.equal(state.fieldZone, null);
      assert.equal(state.players[0].board[0], null); // fragile unit relying on H.A.R.M cleaned up
    });

    it('resolves expired quiz via timeoutQuiz and ignores premature non-forced timeout', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].board[0] = makeUnit('beat', 0, 'a-beat');
      state.turnPhase = 'battle';
      assert.equal(attackUnit(state, 0, 'a-beat').ok, true);
      assert.equal(state.phase, 'quiz');

      // Premature non-forced timeout is ignored
      timeoutQuiz(state, false);
      assert.equal(state.phase, 'quiz');

      // Forced timeout resolves quiz
      timeoutQuiz(state, true);
      assert.equal(state.phase, 'playing');
      assert.equal(state.quiz, null);
    });
  });

  describe('B10: 3.3 endTurnAfterBattle skips main2', () => {
    it('sets endTurnAfterBattle and ends turn directly when advancing from battle', () => {
      const state = setupGame('deck3', 'deck1');
      state.players[0].board[0] = makeUnit('beat', 0, 'a-beat', { ready: false });
      state.players[0].hand = [makeCard('3.3', 'h-33')];

      assert.equal(advancePhase(state, 0).ok, true); // main1 -> battle
      assert.equal(advancePhase(state, 0).ok, true); // battle -> main2
      assert.equal(playCard(state, 0, 'h-33').ok, true);

      assert.equal(state.turnPhase, 'battle');
      assert.equal(state.endTurnAfterBattle, true);
      assert.equal(state.players[0].board[0]?.ready, true);

      assert.equal(advancePhase(state, 0).ok, true); // ends turn instead of main2
      assert.equal(state.activePlayerIndex, 1);
      assert.equal(state.turnPhase, 'main1');
      assert.equal(state.endTurnAfterBattle, false);
    });
  });
});
