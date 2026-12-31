import { DEFAULT_DECK_1_COUNTS, DEFAULT_DECK_2_COUNTS, DEFAULT_DECK_3_COUNTS } from '../data/cards';
import { CustomDeck } from '../types/game';
import { isValidDeckId, MAX_CARD_COPIES, MAX_DECK_SIZE, validateDeckCardsMap } from './gameRules';

export { MAX_CARD_COPIES, MAX_DECK_SIZE, validateDeckCardsMap };

const STORAGE_KEY = 'math_card_custom_decks_v1';

export const PRESET_DECKS: CustomDeck[] = [
  {
    id: 'preset-deck1',
    name: 'เด็คที่ 1: ควบคุมสนามและเวทมนตร์',
    deckId: 'deck1',
    cards: { ...DEFAULT_DECK_1_COUNTS },
    isPreset: true,
  },
  {
    id: 'preset-deck2',
    name: 'เด็คที่ 2: คอมโบและคีย์เวิร์ด',
    deckId: 'deck2',
    cards: { ...DEFAULT_DECK_2_COUNTS },
    isPreset: true,
  },
  {
    id: 'preset-deck3',
    name: 'เด็คที่ 3: ประสานเสียง Midrange',
    deckId: 'deck3',
    cards: { ...DEFAULT_DECK_3_COUNTS },
    isPreset: true,
  },
];

export function getDeckTotalCount(cards: Record<string, number>): number {
  return Object.values(cards).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
}

export function flattenDeckCards(cards: Record<string, number>): string[] {
  const result: string[] = [];
  for (const [defId, qty] of Object.entries(cards)) {
    for (let i = 0; i < qty; i++) {
      result.push(defId);
    }
  }
  return result;
}

export function loadCustomDecks(): CustomDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is CustomDeck =>
        Boolean(d) &&
        typeof d.id === 'string' &&
        typeof d.name === 'string' &&
        isValidDeckId(d.deckId) &&
        d.cards !== null &&
        typeof d.cards === 'object' &&
        !Array.isArray(d.cards)
    );
  } catch {
    return [];
  }
}

export function saveCustomDecks(decks: CustomDeck[]): void {
  try {
    const customOnly = decks.filter((d) => !d.isPreset);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllDecks(): CustomDeck[] {
  return [...PRESET_DECKS, ...loadCustomDecks()];
}
