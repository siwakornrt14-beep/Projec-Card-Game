import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS } from '../src/data/cards';
import { getRandomQuestion, MATH_QUESTIONS } from '../src/data/mathQuestions';
import { PRESET_DECKS } from '../src/utils/deckStorage';
import { validateDeckCardsMap } from '../src/utils/gameRules';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARD_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(CARD_ROOT, 'public');

describe('assetsAndCards', () => {
  it('has 34 cards in CARDS and every card has an existing image file under card/public/', () => {
    const entries = Object.values(CARDS);
    assert.equal(entries.length, 34);

    for (const card of entries) {
      assert.ok(card.image.startsWith('/'), `Image path must start with '/': ${card.id} -> ${card.image}`);
      const relPath = card.image.slice(1);
      const fullPath = path.join(PUBLIC_DIR, relPath);
      assert.ok(fs.existsSync(fullPath), `Missing card image file for ${card.id}: ${fullPath}`);
    }
  });

  it('has 3 preset decks (deck1, deck2, deck3) that each validate to 30 cards', () => {
    assert.equal(PRESET_DECKS.length, 3);
    assert.deepEqual(
      PRESET_DECKS.map((d) => d.deckId),
      ['deck1', 'deck2', 'deck3']
    );

    for (const preset of PRESET_DECKS) {
      const err = validateDeckCardsMap(preset.deckId, preset.cards);
      assert.equal(err, null, `Preset ${preset.id} failed validation: ${err}`);
    }
  });

  it('has 90 valid 4-choice questions (30 per deck) in MATH_QUESTIONS', () => {
    assert.equal(MATH_QUESTIONS.length, 90);
    assert.equal(MATH_QUESTIONS.filter((q) => q.deckId === 'deck1').length, 30);
    assert.equal(MATH_QUESTIONS.filter((q) => q.deckId === 'deck2').length, 30);
    assert.equal(MATH_QUESTIONS.filter((q) => q.deckId === 'deck3').length, 30);
    for (const q of MATH_QUESTIONS) {
      assert.ok(typeof q.question === 'string' && q.question.trim().length > 0);
      assert.equal(q.choices.length, 4, `Question ${q.id} should have 4 choices`);
      for (const c of q.choices) {
        assert.ok(typeof c === 'string' && c.trim().length > 0, `Empty choice in question ${q.id}`);
      }
      assert.ok(
        Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4,
        `Invalid correctIndex in question ${q.id}: ${q.correctIndex}`
      );
    }
    assert.equal(getRandomQuestion('deck1').deckId, 'deck1');
    assert.equal(getRandomQuestion('deck2').deckId, 'deck2');
    assert.equal(getRandomQuestion('deck3').deckId, 'deck3');
  });

  it('DeckLibraryView.tsx does not contain stale Midrange placeholder text', () => {
    const viewPath = path.join(CARD_ROOT, 'src', 'components', 'DeckLibraryView.tsx');
    const source = fs.readFileSync(viewPath, 'utf8');
    assert.equal(source.includes('ยังไม่มีการ์ดในขณะนี้'), false);
  });
});
