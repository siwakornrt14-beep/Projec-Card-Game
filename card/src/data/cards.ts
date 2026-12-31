import { CardDefinition, CardInstance, DeckId } from '../types/game';

export const CARDS: Record<string, CardDefinition> = {
  // ========================
  // เด็คที่ 1: Spell & Control
  // ========================
  '1.3': {
    id: '1.3',
    name: 'การ์ด 1.3',
    deckId: 'deck1',
    type: 'unit',
    manaCost: 3,
    atk: 2,
    hp: 3,
    image: '/cards/deck1/การ์ด 1.3.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อลงสนาม: นำการ์ดเวท 1 ใบจากกองขึ้นมือ และลดค่าร่ายของเวทใบนั้นลง 1 หน่วย',
    needsTarget: 'deck_spell',
  },
  '1.4': {
    id: '1.4',
    name: 'การ์ด 1.4',
    deckId: 'deck1',
    type: 'unit',
    manaCost: 1,
    atk: 1,
    hp: 1,
    image: '/cards/deck1/การ์ด 1.4.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อลงสนาม: ทำให้ยูนิต 1 ใบของคู่แข่งไม่ออกจากสถานะไม่พร้อมในเทิร์นถัดไปของคู่แข่ง',
    needsTarget: 'enemy_unit',
  },
  '1.5': {
    id: '1.5',
    name: 'การ์ด 1.5',
    deckId: 'deck1',
    type: 'unit',
    manaCost: 2,
    atk: 2,
    hp: 2,
    image: '/cards/deck1/การ์ด 1.5.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อลงสนาม: ทำลายยูนิต 1 ใบของคู่แข่งทันที',
    needsTarget: 'enemy_unit',
  },
  'mana_missile': {
    id: 'mana_missile',
    name: 'Mana Missile',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck1/Magic missile.webp',
    isLandscape: false,
    keywords: [],
    description: 'สร้างความเสียหาย 3 หน่วย ให้ยูนิตศัตรู 1 ตัว',
    needsTarget: 'enemy_unit',
  },
  'mana_boom': {
    id: 'mana_boom',
    name: 'Mana Boom',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 3,
    image: '/cards/deck1/Mana bomb.webp',
    isLandscape: false,
    keywords: [],
    description: 'สร้างความเสียหายใส่ยูนิตทุกตัวบนสนามทั้งสองฝ่าย 2 หน่วย',
    needsTarget: 'none',
  },
  '1.1': {
    id: '1.1',
    name: 'การ์ด 1.1',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck1/การ์ด 1.1.webp',
    isLandscape: false,
    keywords: [],
    description: 'สร้างบาเรียป้องกันการโจมตีเข้า HP 1 ครั้ง',
    needsTarget: 'none',
  },
  'wiper': {
    id: 'wiper',
    name: 'Wiper',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 5,
    image: '/cards/deck1/Wiper.png',
    isLandscape: true,
    keywords: [],
    description: 'ทำลายยูนิตฝ่ายตรงข้ามทั้งหมดบนสนาม',
    needsTarget: 'none',
  },
  'golden_apple': {
    id: 'golden_apple',
    name: 'Golden Apple',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck1/Golden Apple.webp',
    isLandscape: false,
    keywords: [],
    description: 'จั่วการ์ด 2 ใบ และฟื้นฟู HP ผู้เล่น 2 หน่วย',
    needsTarget: 'none',
  },
  'library_of_luna': {
    id: 'library_of_luna',
    name: 'Library of Luna',
    deckId: 'deck1',
    type: 'field',
    manaCost: 3,
    image: '/cards/deck1/Library of Luna.jpg',
    isLandscape: false,
    keywords: [],
    description: 'พื้นที่: ค่าร่ายของเวทฝ่ายเราลดลง 1 หน่วย',
    needsTarget: 'none',
  },
  '1.2': {
    id: '1.2',
    name: 'การ์ด 1.2',
    deckId: 'deck1',
    type: 'field',
    manaCost: 3,
    image: '/cards/deck1/การ์ด 1.2.webp',
    isLandscape: false,
    keywords: [],
    description: 'พื้นที่: ค่าร่ายของยูนิตคู่แข่งเพิ่มขึ้น 1 หน่วย',
    needsTarget: 'none',
  },
  '1.6': {
    id: '1.6',
    name: 'การ์ด 1.6',
    deckId: 'deck1',
    type: 'unit',
    manaCost: 2,
    atk: 0,
    hp: 4,
    image: '/cards/deck1/การ์ด 1.6.svg',
    isLandscape: false,
    keywords: [],
    description: 'ยูนิตสายตั้งรับพลังชีวิตสูง',
    needsTarget: 'none',
  },
  '1.7': {
    id: '1.7',
    name: 'การ์ด 1.7',
    deckId: 'deck1',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck1/การ์ด 1.7.svg',
    isLandscape: false,
    keywords: [],
    description: 'สร้างความเสียหาย 1 หน่วย ให้ยูนิตศัตรูทุกตัว',
    needsTarget: 'none',
  },

  // ========================
  // เด็คที่ 2: Keyword & Aggro
  // ========================
  '2.1': {
    id: '2.1',
    name: 'การ์ด 2.1',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 1,
    atk: 1,
    hp: 2,
    image: '/cards/deck2/การ์ด 2.1.webp',
    isLandscape: true,
    keywords: ['สืบทอด'],
    description: 'สืบทอด การ์ด 2.2: ยูนิตนี้ได้รับ +2/+0 และ ทะลวง',
    needsTarget: 'none',
  },
  '2.2': {
    id: '2.2',
    name: 'การ์ด 2.2',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 2,
    atk: 3,
    hp: 2,
    image: '/cards/deck2/การ์ด 2.2.webp',
    isLandscape: true,
    keywords: ['ทะลวง'],
    description: 'ทะลวง | เมื่อลงสนาม: เลือกทิ้งการ์ดบนมือ 1 ใบ นำ "การ์ด 2.1" 1 ใบจากกองขึ้นมือ',
    needsTarget: 'hand_card',
  },
  '2.3': {
    id: '2.3',
    name: 'การ์ด 2.3',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 1,
    atk: 0,
    hp: 3,
    image: '/cards/deck2/การ์ด 2.3.webp',
    isLandscape: true,
    keywords: ['อิไอ'],
    description: 'อิไอ: เมื่อเริ่มเทิร์นหากอยู่ในสถานะพร้อม ได้รับ +2/+0 และ ฉับพลัน ในเทิร์นนี้',
    needsTarget: 'none',
  },
  '2.4': {
    id: '2.4',
    name: 'การ์ด 2.4',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 1,
    atk: 2,
    hp: 1,
    image: '/cards/deck2/การ์ด 2.4.webp',
    isLandscape: true,
    keywords: ['สืบทอด'],
    description: 'สืบทอด การ์ด 2.5: การ์ดนี้ได้รับ เหนือกว่า',
    needsTarget: 'none',
  },
  '2.5': {
    id: '2.5',
    name: 'การ์ด 2.5',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 2,
    atk: 3,
    hp: 2,
    image: '/cards/deck2/การ์ด 2.5.webp',
    isLandscape: true,
    keywords: ['เหนือกว่า'],
    description: 'เหนือกว่า | เมื่อลงสนาม: เลือกทิ้งการ์ดบนมือ 1 ใบ นำ "การ์ด 2.4" 1 ใบจากกองขึ้นมือ',
    needsTarget: 'hand_card',
  },
  '2.6': {
    id: '2.6',
    name: 'การ์ด 2.6',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 4,
    atk: 4,
    hp: 4,
    image: '/cards/deck2/การ์ด 2.6.webp',
    isLandscape: true,
    keywords: [],
    description: 'ทำลายการ์ดบนสนามเราทั้งหมดและทิ้งการ์ดทุกใบบนมือ ได้รับคีย์เวิร์ดตามจำนวนที่ทำลาย (1: ทะลวง, 2: ฉับพลัน, 3+: เหนือกว่า)',
    needsTarget: 'none',
  },
  '2.7': {
    id: '2.7',
    name: 'การ์ด 2.7',
    deckId: 'deck2',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck2/การ์ด 2.7.webp',
    isLandscape: false,
    keywords: [],
    description: 'เลือกยูนิตฝ่ายเราสูงสุด 2 ใบ ได้รับ +1/+1',
    needsTarget: 'ally_unit_2',
  },
  '2.8': {
    id: '2.8',
    name: 'การ์ด 2.8',
    deckId: 'deck2',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck2/การ์ด 2.8.webp',
    isLandscape: false,
    keywords: [],
    description: 'เลือกยูนิตฝ่ายเรา 1 ใบ ได้รับ +2/+0',
    needsTarget: 'ally_unit',
  },
  '2.9': {
    id: '2.9',
    name: 'การ์ด 2.9',
    deckId: 'deck2',
    type: 'spell',
    manaCost: 3,
    image: '/cards/deck2/การ์ด 2.9.webp',
    isLandscape: false,
    keywords: [],
    description: 'ทำลายยูนิตฝ่ายเรา 1 ใบ สร้างความเสียหายใส่ HP คู่แข่ง 3 หน่วย',
    needsTarget: 'ally_unit',
  },
  '2.10': {
    id: '2.10',
    name: 'การ์ด 2.10',
    deckId: 'deck2',
    type: 'field',
    manaCost: 3,
    image: '/cards/deck2/การ์ด 2.10.webp',
    isLandscape: false,
    keywords: [],
    description: 'พื้นที่: ยูนิตฝ่ายเราทุกใบบนสนามได้รับ +1/+0',
    needsTarget: 'none',
  },
  '2.11': {
    id: '2.11',
    name: 'การ์ด 2.11',
    deckId: 'deck2',
    type: 'unit',
    manaCost: 3,
    atk: 2,
    hp: 2,
    image: '/cards/deck2/การ์ด 2.11.svg',
    isLandscape: true,
    keywords: [],
    description: 'เมื่อการ์ดใบนี้ถูกทิ้ง ลงยูนิตนี้ฟรี',
    needsTarget: 'none',
  },
  '2.12': {
    id: '2.12',
    name: 'การ์ด 2.12',
    deckId: 'deck2',
    type: 'spell',
    manaCost: 1,
    image: '/cards/deck2/การ์ด 2.12.svg',
    isLandscape: false,
    keywords: [],
    description: 'เลือกการ์ด 1 ใบจากสนามที่มี สืบทอด จากนั้นนำการ์ดชื่อเดียวกันกับสืบทอดของยูนิตนั้นขึ้นมือ',
    needsTarget: 'ally_inherit_unit',
  },

  // ========================
  // เด็คที่ 3: Midrange
  // ========================
  'quaver': {
    id: 'quaver',
    name: 'Quaver',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 1,
    atk: 1,
    hp: 1,
    image: '/cards/deck3/Quaver.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อการ์ดนี้เข้าสู่สนาม: เลือกยูนิต 1 ใบในมือได้รับ +1/+1',
    needsTarget: 'hand_unit',
  },
  'treble': {
    id: 'treble',
    name: 'Treble',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 2,
    atk: 2,
    hp: 2,
    image: '/cards/deck3/Treble.webp',
    isLandscape: false,
    keywords: ['สืบทอด'],
    description: 'เมื่อเข้าสู่เฟสโจมตีของเราได้รับ +1/+0 | สืบทอด Clef: เมื่อเข้าสู่เฟสโจมตีของเรา Clef ได้รับ +1/+0',
    needsTarget: 'none',
  },
  'clef': {
    id: 'clef',
    name: 'Clef',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 2,
    atk: 2,
    hp: 2,
    image: '/cards/deck3/Clef.webp',
    isLandscape: false,
    keywords: ['สืบทอด'],
    description: 'เมื่อเข้าสู่เฟสโจมตีของเราได้รับ +0/+1 | สืบทอด Treble: เมื่อเข้าสู่เฟสโจมตีของเรา Treble ได้รับ +0/+1',
    needsTarget: 'none',
  },
  'beat': {
    id: 'beat',
    name: 'Beat',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 3,
    atk: 3,
    hp: 3,
    image: '/cards/deck3/Beat.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อการ์ดนี้เข้าสู่สนาม: ยูนิตฝ่ายเราใบอื่นทุกใบได้รับ +1/+1',
    needsTarget: 'none',
  },
  'penny': {
    id: 'penny',
    name: 'Penny',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 4,
    atk: 2,
    hp: 4,
    image: '/cards/deck3/Penny.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อการ์ดนี้เข้าสู่สนาม: เลือกลดพลังโจมตีของยูนิตศัตรู 1 ตัว ลง -2/-0',
    needsTarget: 'enemy_unit',
  },
  'rest': {
    id: 'rest',
    name: 'Rest',
    deckId: 'deck3',
    type: 'unit',
    manaCost: 5,
    atk: 3,
    hp: 5,
    image: '/cards/deck3/Rest.webp',
    isLandscape: false,
    keywords: [],
    description: 'เมื่อการ์ดนี้เข้าสู่สนาม: เลือกยูนิตศัตรู 1 ใบ ไม่สามารถป้องกันได้ในเทิร์นนี้ และไม่สามารถโจมตีได้ในเทิร์นถัดไปของศัตรู',
    needsTarget: 'enemy_unit',
  },
  '3.1': {
    id: '3.1',
    name: 'การ์ด 3.1',
    deckId: 'deck3',
    type: 'spell',
    manaCost: 2,
    image: '/cards/deck3/การ์ด 3.1.svg',
    isLandscape: false,
    keywords: [],
    description: 'เลือกยูนิตของเรา 2 ใบ ได้รับ +2/+2 ในเทิร์นนี้',
    needsTarget: 'ally_unit_2',
  },
  '3.2': {
    id: '3.2',
    name: 'การ์ด 3.2',
    deckId: 'deck3',
    type: 'spell',
    manaCost: 3,
    image: '/cards/deck3/การ์ด 3.2.svg',
    isLandscape: false,
    keywords: [],
    description: 'เลือกยูนิตของเรา 2 ใบ แสดงผลความสามารถเมื่อเข้าสู่สนามของการ์ดนั้นอีกครั้ง',
    needsTarget: 'ally_unit_2',
  },
  '3.3': {
    id: '3.3',
    name: 'การ์ด 3.3',
    deckId: 'deck3',
    type: 'spell',
    manaCost: 4,
    image: '/cards/deck3/การ์ด 3.3.svg',
    isLandscape: false,
    keywords: [],
    description: 'ใช้ได้ใน Main Phase 2 เท่านั้น: มอบสถานะพร้อมให้ยูนิตทุกใบและเข้าเล่นในเฟสโจมตีอีกครั้ง เมื่อจบเฟสโจมตีนั้น จบเทิร์นของคุณทันที',
    needsTarget: 'none',
    main2Only: true,
  },
  'harm': {
    id: 'harm',
    name: 'H.A.R.M',
    deckId: 'deck3',
    type: 'field',
    manaCost: 3,
    image: '/cards/deck3/H.A.R.M.png',
    isLandscape: false,
    keywords: [],
    description: 'พื้นที่: ยูนิตของเราทุกใบได้รับ +1/+1',
    needsTarget: 'none',
  },
};

export const DECK_1_IDS = ['1.3', '1.4', '1.5', '1.6', 'mana_missile', 'mana_boom', '1.1', 'wiper', 'golden_apple', '1.7', 'library_of_luna', '1.2'];
export const DECK_2_IDS = ['2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.11', '2.7', '2.8', '2.9', '2.12', '2.10'];
export const DECK_3_IDS: string[] = ['quaver', 'treble', 'clef', 'beat', 'penny', 'rest', '3.1', '3.2', '3.3', 'harm'];

export const DECK_ARCHETYPE_LABEL: Record<DeckId, string> = {
  deck2: 'Aggro',
  deck3: 'Midrange',
  deck1: 'Control',
};

export function getDeckPoolIds(deckId: DeckId): string[] {
  if (deckId === 'deck1') return DECK_1_IDS;
  if (deckId === 'deck2') return DECK_2_IDS;
  return DECK_3_IDS;
}

export const DEFAULT_DECK_1_COUNTS: Record<string, number> = {
  '1.3': 3, '1.4': 3, '1.5': 3, '1.6': 2,
  'mana_missile': 3, 'mana_boom': 2, '1.1': 2, 'wiper': 2,
  'golden_apple': 3, '1.7': 3, 'library_of_luna': 2, '1.2': 2,
};

export const DEFAULT_DECK_2_COUNTS: Record<string, number> = {
  '2.1': 3, '2.2': 3, '2.3': 2, '2.4': 3,
  '2.5': 3, '2.6': 2, '2.11': 3, '2.7': 2,
  '2.8': 2, '2.9': 2, '2.12': 3, '2.10': 2,
};

export const DEFAULT_DECK_3_COUNTS: Record<string, number> = {
  'quaver': 3, 'treble': 3, 'clef': 3, 'beat': 3,
  'penny': 3, 'rest': 3, '3.1': 3, '3.2': 3,
  '3.3': 3, 'harm': 3,
};

export function buildDeck(deckId: DeckId, playerPrefix: string, customCardIds?: string[]): CardInstance[] {
  const deck: CardInstance[] = [];
  let counter = 0;

  if (customCardIds && customCardIds.length > 0) {
    for (const defId of customCardIds) {
      if (!CARDS[defId]) continue;
      counter++;
      deck.push({
        instanceId: `${playerPrefix}-${defId}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
        defId,
      });
    }
  } else {
    const counts =
      deckId === 'deck1'
        ? DEFAULT_DECK_1_COUNTS
        : deckId === 'deck2'
          ? DEFAULT_DECK_2_COUNTS
          : DEFAULT_DECK_3_COUNTS;
    for (const [defId, qty] of Object.entries(counts)) {
      for (let copy = 0; copy < qty; copy++) {
        counter++;
        deck.push({
          instanceId: `${playerPrefix}-${defId}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
          defId,
        });
      }
    }
  }

  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
