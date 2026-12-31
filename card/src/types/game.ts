export type DeckId = 'deck1' | 'deck2' | 'deck3';

export type CardType = 'unit' | 'spell' | 'field';

export type Keyword = 'สืบทอด' | 'ทะลวง' | 'ฉับพลัน' | 'อิไอ' | 'เหนือกว่า';

export type TargetType =
  | 'enemy_unit'
  | 'ally_unit'
  | 'ally_unit_2'
  | 'ally_inherit_unit'
  | 'hand_card'
  | 'hand_unit'
  | 'deck_spell'
  | 'none';

export type PendingTargetType = 'enemy_unit' | 'ally_unit' | 'hand_card' | 'hand_unit' | 'deck_spell';

export interface CustomDeck {
  id: string;
  name: string;
  deckId: DeckId;
  cards: Record<string, number>;
  isPreset?: boolean;
}

export interface CardDefinition {
  id: string;
  name: string;
  deckId: DeckId;
  type: CardType;
  manaCost: number;
  atk?: number;
  hp?: number;
  image: string;
  isLandscape: boolean;
  keywords: Keyword[];
  description: string;
  needsTarget?: TargetType;
  main2Only?: boolean;
}

export interface CardInstance {
  instanceId: string;
  defId: string;
  manaDiscount?: number;
  atkBuff?: number;
  hpBuff?: number;
}

export interface BoardUnit {
  instanceId: string;
  defId: string;
  ownerIndex: 0 | 1;
  baseAtk: number;
  baseHp: number;
  atkModifier: number;
  hpModifier: number;
  ready: boolean;
  frozenNextTurn: boolean;
  cannotBlockThisTurn?: boolean;
  tempAtkBuff: number;
  tempHpBuff?: number;
  tempKeywords: Keyword[];
  grantedKeywords: Keyword[];
}

export interface FieldCardState {
  instanceId: string;
  defId: string;
  ownerIndex: 0 | 1;
}

export interface PlayerState {
  id: string;
  name: string;
  deckId: DeckId;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  hand: CardInstance[];
  deck: CardInstance[];
  graveyard: CardInstance[];
  board: (BoardUnit | null)[];
  barrierActive: boolean;
}

export interface MathQuestion {
  id: number;
  deckId: DeckId;
  question: string;
  choices: string[];
  correctIndex: number;
  category: string;
}

export interface QuizState {
  type: 'direct_attack' | 'piercing' | 'field_duel';
  question: MathQuestion;
  attackerPlayerIndex: 0 | 1;
  attackerInstanceId?: string;
  piercingDamage?: number;
  failedPlayerIndices?: (0 | 1)[];
  pendingFieldCard?: {
    playerIndex: 0 | 1;
    card: CardInstance;
  };
  expiresAt: number;
}

export type TurnPhase = 'main1' | 'battle' | 'main2';

export interface PendingAbilityState {
  playerIndex: 0 | 1;
  unitInstanceId: string;
  unitDefId: string;
  needsTarget: PendingTargetType;
  remainingUnitIds: string[];
}

export type AbilityEffectKind =
  | 'projectile'
  | 'aoe_blast'
  | 'frost'
  | 'destroy'
  | 'barrier'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'arcane'
  | 'field';

export interface AbilityEffectTarget {
  zone: 'slot' | 'avatar' | 'field';
  playerIndex: 0 | 1;
  slotIndex?: number;
}

export interface AbilityEffectEvent {
  id: string;
  ts: number;
  defId: string;
  kind: AbilityEffectKind;
  playerIndex: 0 | 1;
  source?: AbilityEffectTarget;
  targets: AbilityEffectTarget[];
}

export interface GameState {
  roomId: string;
  phase: 'waiting' | 'playing' | 'quiz' | 'ended';
  turnPhase: TurnPhase;
  turnNumber: number;
  activePlayerIndex: 0 | 1;
  players: [PlayerState, PlayerState];
  fieldZone: FieldCardState | null;
  quiz: QuizState | null;
  pendingAbility?: PendingAbilityState | null;
  endTurnAfterBattle?: boolean;
  recentEffects?: AbilityEffectEvent[];
  winnerIndex: 0 | 1 | null;
  logs: string[];
}
