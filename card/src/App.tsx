import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { BookOpen, Check, Copy, LogOut, ScrollText, Settings, User, Volume2, VolumeX, X } from 'lucide-react';
import { CARDS, DECK_ARCHETYPE_LABEL } from './data/cards';
import { BoardUnit, CardDefinition, CardInstance, CustomDeck, DeckId, GameState } from './types/game';
import { CardView } from './components/CardView';
import { HandCard } from './components/HandCard';
import { TableArenaBg } from './components/TableArenaBg';
import {
  ArrowSnapTarget,
  ArrowTargetMode,
  AttackLungeEvent,
  DropTargetResult,
  OPP_AVATAR_XZ,
  OPP_ROW_Z,
  PendingUnitPlay,
  SLOT_X,
} from './utils/cardGeometry3D';
import { getEffectiveManaCost, getEffectiveUnit } from './utils/gameRules';
import { QuizModal } from './components/QuizModal';
import { ManaGauge } from './components/ManaGauge';
import { CardInspectModal } from './components/CardInspectModal';
import { DeckSelectModal } from './components/DeckSelectModal';
import { RulebookModal } from './components/RulebookModal';
import { DeckBuilderScreen } from './components/DeckBuilderScreen';
import { DeckLibraryView } from './components/DeckLibraryView';
import { AuthScreen } from './components/AuthScreen';
import { flattenDeckCards, PRESET_DECKS } from './utils/deckStorage';
import {
  apiDeleteDeck,
  apiFetchMe,
  apiListDecks,
  apiLogout,
  apiSaveDeck,
  AuthUser,
} from './utils/api';
import { isSoundMuted, playSound, setSoundMuted } from './utils/sound';

const socket: Socket = io();

type ArrowTargetResolver = (
  clientX: number,
  clientY: number,
  mode: ArrowTargetMode,
  attacker?: BoardUnit
) => ArrowSnapTarget | null;

type HandPointerDrag = {
  card: CardInstance;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
};

export function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [playerName, setPlayerName] = useState('ผู้เล่น 1');
  const [allDecks, setAllDecks] = useState<CustomDeck[]>(() => [...PRESET_DECKS]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(PRESET_DECKS[0].id);
  const [lobbyTab, setLobbyTab] = useState<'play' | 'decks'>('play');
  const [deckBuilderOpen, setDeckBuilderOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<CustomDeck | null>(null);
  const [newDeckArchetype, setNewDeckArchetype] = useState<DeckId>('deck2');
  const [joinCode, setJoinCode] = useState('');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [myIndex, setMyIndex] = useState<0 | 1 | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [targeting, setTargeting] = useState<{
    card: CardInstance;
    slotIndex?: number;
    selectedIds: string[];
  } | null>(null);
  const [deckSelect, setDeckSelect] = useState<{
    card: CardInstance;
    slotIndex?: number;
  } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [pointerDrag, setPointerDrag] = useState<HandPointerDrag | null>(null);
  const pointerDragRef = useRef<HandPointerDrag | null>(null);
  const beginPointerDrag = useCallback((drag: HandPointerDrag) => {
    pointerDragRef.current = drag;
    setPointerDrag(drag);
  }, []);
  const dropResolverRef = useRef<((clientX: number, clientY: number) => DropTargetResult) | null>(null);
  const registerDropResolver = useCallback(
    (resolver: (clientX: number, clientY: number) => DropTargetResult) => {
      dropResolverRef.current = resolver;
    },
    []
  );
  const arrowTargetResolverRef = useRef<ArrowTargetResolver | null>(null);
  const registerArrowTargetResolver = useCallback(
    (
      resolver: (
        clientX: number,
        clientY: number,
        mode: 'attack' | 'enemy_unit' | 'ally_unit',
        attacker?: BoardUnit
      ) => ArrowSnapTarget | null
    ) => {
      arrowTargetResolverRef.current = resolver as ArrowTargetResolver;
    },
    []
  );
  const handCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [attackDrag, setAttackDrag] = useState<{
    attacker: BoardUnit;
    originX: number;
    originY: number;
    x: number;
    y: number;
    snappedTarget: ArrowSnapTarget | null;
  } | null>(null);
  const [targetingSnap, setTargetingSnap] = useState<ArrowSnapTarget | null>(null);
  const [targetingHandSnap, setTargetingHandSnap] = useState<{
    instanceId: string;
    centerX: number;
    centerY: number;
  } | null>(null);
  const [pendingUnitPlay, setPendingUnitPlay] = useState<PendingUnitPlay | null>(null);
  const [lungeEvent, setLungeEvent] = useState<AttackLungeEvent | null>(null);

  useEffect(() => {
    if (!lungeEvent) return;
    const timer = setTimeout(() => setLungeEvent(null), 500);
    return () => clearTimeout(timer);
  }, [lungeEvent]);
  const [inspectCard, setInspectCard] = useState<CardDefinition | null>(null);
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [muted, setMuted] = useState(isSoundMuted());
  const [hoveredHandCardId, setHoveredHandCardId] = useState<string | null>(null);
  const [optimisticSpent, setOptimisticSpent] = useState(0);
  const [awaitingPhase, setAwaitingPhase] = useState(false);

  const showCenterToast = useCallback((msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 2500);
  }, []);

  const emitPlayCard = useCallback(
    (
      card: CardInstance,
      payload: { slotIndex?: number; targetInstanceId?: string; targetInstanceIds?: string[] }
    ) => {
      if (!gameState || myIndex === null || !roomId) return;
      setOptimisticSpent(getEffectiveManaCost(gameState, myIndex, card));
      socket.emit('play_card', { roomId, cardInstanceId: card.instanceId, ...payload });
    },
    [gameState, myIndex, roomId]
  );

  const handlePlayHandCard = useCallback(
    (card: CardInstance, slotIndex?: number) => {
      if (!gameState || myIndex === null) return;
      const isTurn = gameState.activePlayerIndex === myIndex && gameState.phase === 'playing';
      if (!isTurn) {
        playSound('card-invalid-drop');
        showCenterToast('ยังไม่ถึงเทิร์นของคุณ');
        return;
      }
      if (gameState.pendingAbility) {
        playSound('card-invalid-drop');
        showCenterToast('กรุณาเลือกเป้าหมายของความสามารถที่รอดำเนินการก่อน');
        return;
      }
      if (gameState.turnPhase === 'battle') {
        playSound('card-invalid-drop');
        showCenterToast('ลงการ์ดไม่ได้ในเฟสต่อสู้');
        return;
      }
      const mePlayer = gameState.players[myIndex];
      const oppPlayer = gameState.players[myIndex === 0 ? 1 : 0];
      const def = CARDS[card.defId];
      if (!def) return;
      if (def.main2Only && gameState.turnPhase !== 'main2') {
        playSound('card-invalid-drop');
        showCenterToast('การ์ดนี้ใช้ได้เฉพาะใน Main Phase 2 เท่านั้น');
        return;
      }
      const cost = getEffectiveManaCost(gameState, myIndex, card);
      if (mePlayer.mana < cost) {
        playSound('not-enough-mana');
        showCenterToast(`Mana ไม่เพียงพอ (ต้องการ ${cost} Mana)`);
        return;
      }
      if (def.type === 'unit' && mePlayer.board.every((u) => u !== null)) {
        playSound('card-invalid-drop');
        showCenterToast('ช่องยูนิตเต็มแล้ว');
        return;
      }

      const targetType = def.needsTarget ?? 'none';

      if (targetType === 'enemy_unit') {
        if (oppPlayer.board.some((u) => u !== null)) {
          setTargeting({ card, slotIndex, selectedIds: [] });
          setTargetingSnap(null);
          setTargetingHandSnap(null);
          return;
        }
        if (def.type === 'spell') {
          showCenterToast('ไม่มีเป้าหมายที่เลือกได้');
          return;
        }
      } else if (targetType === 'ally_unit' || targetType === 'ally_unit_2') {
        if (mePlayer.board.some((u) => u !== null)) {
          setTargeting({ card, slotIndex, selectedIds: [] });
          setTargetingSnap(null);
          setTargetingHandSnap(null);
          return;
        }
        if (def.type === 'spell') {
          showCenterToast('ไม่มีเป้าหมายที่เลือกได้');
          return;
        }
      } else if (targetType === 'ally_inherit_unit') {
        if (
          mePlayer.board.some(
            (u) => u !== null && getEffectiveUnit(gameState, myIndex, u).keywords.includes('สืบทอด')
          )
        ) {
          setTargeting({ card, slotIndex, selectedIds: [] });
          setTargetingSnap(null);
          setTargetingHandSnap(null);
          return;
        }
        showCenterToast('ไม่มียูนิตฝ่ายเราที่มีคีย์เวิร์ด "สืบทอด" บนสนาม');
        return;
      } else if (targetType === 'hand_card') {
        if (mePlayer.hand.some((c) => c.instanceId !== card.instanceId)) {
          setTargeting({ card, slotIndex, selectedIds: [] });
          setTargetingSnap(null);
          setTargetingHandSnap(null);
          return;
        }
      } else if (targetType === 'hand_unit') {
        if (mePlayer.hand.some((c) => c.instanceId !== card.instanceId && CARDS[c.defId]?.type === 'unit')) {
          setTargeting({ card, slotIndex, selectedIds: [] });
          setTargetingSnap(null);
          setTargetingHandSnap(null);
          return;
        }
      } else if (targetType === 'deck_spell') {
        if (mePlayer.deck.some((c) => CARDS[c.defId]?.type === 'spell')) {
          setDeckSelect({ card, slotIndex });
          return;
        }
      }

      playSound(def.type === 'spell' ? 'spell-cast' : 'card-play');
      emitPlayCard(card, { slotIndex });
    },
    [emitPlayCard, gameState, myIndex, showCenterToast]
  );

  useEffect(() => {
    socket.on('game_state', (newState: GameState) => {
      setGameState((prev) => {
        if (!prev) {
          playSound('deck-square-up');
        }
        if (newState.phase === 'quiz' && prev?.phase !== 'quiz') playSound('quiz-start');
        if (newState.phase === 'ended' && prev?.phase !== 'ended') {
          playSound(newState.winnerIndex === myIndex ? 'victory' : 'defeat');
        }
        if (prev && newState.activePlayerIndex !== prev.activePlayerIndex && newState.activePlayerIndex === myIndex) {
          playSound('turn-start');
        } else if (
          prev &&
          myIndex !== null &&
          newState.activePlayerIndex === myIndex &&
          newState.players[myIndex].hand.length > prev.players[myIndex].hand.length
        ) {
          playSound('card-draw');
        }
        return newState;
      });
      setTargeting(null);
      setTargetingSnap(null);
      setTargetingHandSnap(null);
      setDeckSelect(null);
      pointerDragRef.current = null;
      setPointerDrag(null);
      setAttackDrag(null);
      setPendingUnitPlay(null);
      setOptimisticSpent(0);
      setAwaitingPhase(false);
    });

    socket.on('action_error', (msg: string) => {
      setPendingUnitPlay(null);
      setOptimisticSpent(0);
      setAwaitingPhase(false);
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 3000);
    });

    socket.on('quiz_result', ({ correct }: { correct: boolean }) => {
      playSound(correct ? 'quiz-correct' : 'quiz-wrong');
    });

    socket.on('opponent_disconnected', () => {
      setErrorMsg('คู่แข่งหลุดการเชื่อมต่อ ห้องถูกปิดแล้ว');
      setGameState(null);
      setRoomId(null);
      setMyIndex(null);
      setLogOpen(false);
    });

    return () => {
      socket.off('game_state');
      socket.off('action_error');
      socket.off('quiz_result');
      socket.off('opponent_disconnected');
    };
  }, [myIndex]);

  const isPointerDragging = pointerDrag !== null;

  useEffect(() => {
    if (!isPointerDragging) return;

    const onPointerMove = (e: PointerEvent) => {
      setPointerDrag((prev) => {
        if (!prev) return null;
        const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
        const active = prev.active || dist > 8;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        return {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          vx: prev.vx * 0.55 + dx * 0.45,
          vy: prev.vy * 0.55 + dy * 0.45,
          active,
        };
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const current = pointerDragRef.current;
      pointerDragRef.current = null;
      setPointerDrag(null);
      setHoveredHandCardId(null);
      if (!current) return;

      const wasActive =
        current.active || Math.hypot(e.clientX - current.startX, e.clientY - current.startY) > 8;
      if (!wasActive) return;

      const x = e.clientX;
      const y = e.clientY;
      setMousePos({ x, y });

      const def = CARDS[current.card.defId];
      const dropTarget = dropResolverRef.current?.(x, y) ?? null;
      if (!dropTarget) {
        playSound('card-invalid-drop');
        return;
      }

      if (def.type === 'unit') {
        if (dropTarget.zone !== 'player_slot') {
          playSound('card-invalid-drop');
          return;
        }

        if (gameState && myIndex !== null) {
          const myPlayer = gameState.players[myIndex];
          if (myPlayer.board[dropTarget.slotIndex] !== null) {
            if (myPlayer.board.every((u) => u !== null)) {
              handlePlayHandCard(current.card, dropTarget.slotIndex);
            } else {
              playSound('card-invalid-drop');
            }
            return;
          }

          if (
            gameState.activePlayerIndex === myIndex &&
            gameState.phase === 'playing' &&
            !gameState.pendingAbility &&
            gameState.turnPhase !== 'battle' &&
            myPlayer.mana >= getEffectiveManaCost(gameState, myIndex, current.card) &&
            (def.needsTarget ?? 'none') === 'none'
          ) {
            setPendingUnitPlay({
              instanceId: current.card.instanceId,
              defId: current.card.defId,
              slotIndex: dropTarget.slotIndex,
              fromX: dropTarget.worldX,
              fromZ: dropTarget.worldZ,
            });
          }
        }
        handlePlayHandCard(current.card, dropTarget.slotIndex);
        return;
      }

      if (def.type === 'field') {
        if (dropTarget.zone === 'field') {
          handlePlayHandCard(current.card);
        } else {
          playSound('card-invalid-drop');
        }
        return;
      }

      if (def.type === 'spell') {
        handlePlayHandCard(current.card);
      }
    };

    const onCancelDrag = () => {
      pointerDragRef.current = null;
      setPointerDrag(null);
      setHoveredHandCardId(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onCancelDrag);
    window.addEventListener('blur', onCancelDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onCancelDrag);
      window.removeEventListener('blur', onCancelDrag);
    };
  }, [isPointerDragging, gameState, myIndex, handlePlayHandCard]);

  // Attack-arrow drag from a ready ally unit
  useEffect(() => {
    if (!attackDrag) return;

    const onPointerMove = (e: PointerEvent) => {
      setAttackDrag((prev) => {
        if (!prev) return null;
        const snappedTarget =
          arrowTargetResolverRef.current?.(e.clientX, e.clientY, 'attack', prev.attacker) ?? null;
        return {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          snappedTarget,
        };
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const current = attackDrag;
      setAttackDrag(null);
      if (!roomId || !gameState || myIndex === null) return;

      const snapped =
        current.snappedTarget ??
        arrowTargetResolverRef.current?.(e.clientX, e.clientY, 'attack', current.attacker) ??
        null;

      if (!snapped) return;

      const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;
      const oppBoard = gameState.players[oppIndex].board;

      if (snapped.kind === 'enemy_unit' && snapped.unit) {
        const targetIdx = oppBoard.findIndex((u) => u?.instanceId === snapped.unit!.instanceId);
        if (targetIdx !== -1) {
          setLungeEvent({
            attackerInstanceId: current.attacker.instanceId,
            targetX: SLOT_X[targetIdx],
            targetZ: OPP_ROW_Z,
            ts: Date.now(),
          });
        }
        playSound('attack');
        socket.emit('attack', {
          roomId,
          attackerInstanceId: current.attacker.instanceId,
          targetInstanceId: snapped.unit.instanceId,
        });
      } else if (snapped.kind === 'enemy_avatar') {
        setLungeEvent({
          attackerInstanceId: current.attacker.instanceId,
          targetX: OPP_AVATAR_XZ[0],
          targetZ: OPP_AVATAR_XZ[1],
          ts: Date.now(),
        });
        playSound('attack');
        socket.emit('attack', {
          roomId,
          attackerInstanceId: current.attacker.instanceId,
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAttackDrag(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [attackDrag, gameState, myIndex, roomId]);

  useEffect(() => {
    const activePending =
      gameState?.pendingAbility && gameState.pendingAbility.playerIndex === myIndex
        ? gameState.pendingAbility
        : null;
    if (!targeting && (!activePending || activePending.needsTarget === 'deck_spell')) return;
    const nt = activePending ? activePending.needsTarget : CARDS[targeting!.card.defId].needsTarget;
    const myHand = gameState && myIndex !== null ? gameState.players[myIndex].hand : [];

    const onMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });

      if (nt === 'enemy_unit') {
        setTargetingSnap(arrowTargetResolverRef.current?.(e.clientX, e.clientY, 'enemy_unit') ?? null);
        setTargetingHandSnap(null);
      } else if (nt === 'ally_unit' || nt === 'ally_unit_2') {
        setTargetingSnap(arrowTargetResolverRef.current?.(e.clientX, e.clientY, 'ally_unit') ?? null);
        setTargetingHandSnap(null);
      } else if (nt === 'ally_inherit_unit') {
        setTargetingSnap(arrowTargetResolverRef.current?.(e.clientX, e.clientY, 'ally_inherit_unit') ?? null);
        setTargetingHandSnap(null);
      } else if (nt === 'hand_card' || nt === 'hand_unit') {
        setTargetingSnap(null);
        let found: { instanceId: string; centerX: number; centerY: number } | null = null;
        for (const [id, el] of Object.entries(handCardRefs.current)) {
          if (!el || id === targeting?.card.instanceId) continue;
          const handCard = myHand.find((c) => c.instanceId === id);
          if (!handCard) continue;
          if (nt === 'hand_unit' && CARDS[handCard.defId]?.type !== 'unit') continue;
          const r = el.getBoundingClientRect();
          if (
            e.clientX >= r.left - 12 &&
            e.clientX <= r.right + 12 &&
            e.clientY >= r.top - 12 &&
            e.clientY <= r.bottom + 12
          ) {
            found = {
              instanceId: id,
              centerX: r.left + r.width / 2,
              centerY: r.top + r.height / 2,
            };
            break;
          }
        }
        setTargetingHandSnap(found);
      } else {
        setTargetingSnap(null);
        setTargetingHandSnap(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTargeting(null);
        setTargetingSnap(null);
        setTargetingHandSnap(null);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [targeting, gameState, myIndex]);

  const openInspectCard = useCallback((def: CardDefinition) => {
    playSound('card-flip');
    setInspectCard(def);
  }, []);

  const loadUserDecks = useCallback(async (user: AuthUser) => {
    setAuthUser(user);
    setPlayerName(user.username);
    try {
      const userDecks = await apiListDecks();
      setAllDecks([...PRESET_DECKS, ...userDecks]);
    } catch {
      setAllDecks([...PRESET_DECKS]);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    apiFetchMe().then(async (user) => {
      if (!mounted) return;
      if (user) {
        await loadUserDecks(user);
      }
      if (mounted) setAuthChecking(false);
    });
    return () => {
      mounted = false;
    };
  }, [loadUserDecks]);

  const activeDeck = allDecks.find((d) => d.id === selectedDeckId) ?? allDecks[0];

  const handleSaveCustomDeck = async (saved: CustomDeck) => {
    try {
      const persisted = await apiSaveDeck(saved);
      setAllDecks((prev) => {
        const exists = prev.some((d) => d.id === persisted.id);
        return exists
          ? prev.map((d) => (d.id === persisted.id ? persisted : d))
          : [...PRESET_DECKS, persisted, ...prev.filter((d) => !d.isPreset && d.id !== persisted.id)];
      });
      setSelectedDeckId(persisted.id);
      setDeckBuilderOpen(false);
      setEditingDeck(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกเด็คได้');
      setTimeout(() => setErrorMsg(null), 3500);
    }
  };

  const handleDeleteCustomDeck = async (id: string) => {
    playSound('menu-click');
    try {
      await apiDeleteDeck(id);
      setAllDecks((prev) => prev.filter((d) => d.id !== id));
      if (selectedDeckId === id) {
        setSelectedDeckId(PRESET_DECKS[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถลบเด็คได้');
      setTimeout(() => setErrorMsg(null), 3500);
    }
  };

  const handleLogout = async () => {
    playSound('menu-click');
    await apiLogout();
    setAuthUser(null);
    setAllDecks([...PRESET_DECKS]);
    setSelectedDeckId(PRESET_DECKS[0].id);
  };

  const handleCreateRoom = () => {
    playSound('menu-click');
    socket.emit(
      'create_room',
      {
        name: playerName,
        deckId: activeDeck.deckId,
        customCards: flattenDeckCards(activeDeck.cards),
      },
      (res: { ok: boolean; roomId: string; playerIndex: 0 }) => {
        if (res.ok) {
          setRoomId(res.roomId);
          setMyIndex(res.playerIndex);
        }
      }
    );
  };

  const handleJoinRoom = () => {
    if (!joinCode.trim()) return;
    playSound('menu-click');
    socket.emit(
      'join_room',
      {
        roomId: joinCode,
        name: playerName,
        deckId: activeDeck.deckId,
        customCards: flattenDeckCards(activeDeck.cards),
      },
      (res: { ok: boolean; roomId?: string; playerIndex?: 1; error?: string }) => {
        if (res.ok && res.roomId !== undefined && res.playerIndex !== undefined) {
          setRoomId(res.roomId);
          setMyIndex(res.playerIndex);
        } else {
          setErrorMsg(res.error || 'ไม่สามารถเข้าห้องได้');
          setTimeout(() => setErrorMsg(null), 3000);
        }
      }
    );
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playSound('menu-click');
  };

  // ========================
  // AUTH GATE
  // ========================
  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        กำลังตรวจสอบบัญชีผู้ใช้...
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onSuccess={loadUserDecks} />;
  }

  // ========================
  // LOBBY VIEW (SEPARATED TOP NAV + PLAY / DECKS)
  // ========================
  if (!gameState || myIndex === null || !roomId) {
    return (
      <div className="relative min-h-screen text-slate-100 flex flex-col">
        <div className="ui-menu-bg" aria-hidden="true" />
        {/* Top Bar (Centered utility controls) */}
        <header className="relative z-10 shrink-0 px-4 sm:px-8 py-3.5">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-3">
            <div className="flex items-center gap-1.5 ui-pixel-input text-xs text-slate-200">
              <User className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-semibold">{authUser.username}</span>
            </div>
            <button
              onClick={() => {
                playSound('menu-click');
                setRulebookOpen(true);
              }}
              className="ui-pixel-btn-dark flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              กติกา
            </button>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="ui-pixel-btn-dark flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">ออกจากระบบ</span>
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
          {errorMsg && (
            <div className="w-full max-w-lg mb-6 p-3.5 rounded-xl bg-rose-950/85 border border-rose-500/50 text-rose-200 text-sm text-center">
              {errorMsg}
            </div>
          )}

          {roomId && !gameState ? (
            <div className="w-full max-w-md ui-pixel-panel text-center py-8 space-y-5 shadow-2xl">
              <div className="text-sm text-slate-300">รหัสห้องของคุณ (ส่งให้เพื่อนเพื่อเข้าร่วม):</div>
              <div className="text-5xl font-display font-extrabold tracking-widest text-amber-300">
                {roomId}
              </div>
              <div className="text-xs text-slate-400 animate-pulse">กำลังรอผู้เล่นคนที่ 2 เข้าร่วม...</div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => {
                    playSound('menu-click');
                    navigator.clipboard?.writeText(roomId).catch(() => {});
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="ui-pixel-btn flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                >
                  {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedCode ? 'คัดลอกแล้ว' : 'คัดลอกรหัสห้อง'}
                </button>
                <button
                  onClick={() => {
                    playSound('menu-click');
                    socket.emit('leave_room', { roomId });
                    setRoomId(null);
                    setMyIndex(null);
                    setGameState(null);
                    setCopiedCode(false);
                  }}
                  className="ui-pixel-btn-dark text-xs font-bold text-rose-300 cursor-pointer hover:brightness-110"
                >
                  ยกเลิกห้อง
                </button>
              </div>
            </div>
          ) : lobbyTab === 'decks' ? (
            <DeckLibraryView
              decks={allDecks}
              selectedDeckId={activeDeck.id}
              onSelectDeck={(id) => setSelectedDeckId(id)}
              onCreateNew={(chosenDeckId) => {
                setEditingDeck(null);
                setNewDeckArchetype(chosenDeckId);
                setDeckBuilderOpen(true);
              }}
              onEditDeck={(deck) => {
                setEditingDeck(deck);
                setNewDeckArchetype(deck.deckId);
                setDeckBuilderOpen(true);
              }}
              onDeleteDeck={handleDeleteCustomDeck}
              onBack={() => setLobbyTab('play')}
            />
          ) : (
            <div className="w-full max-w-lg ui-pixel-panel shadow-2xl space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-display font-bold text-amber-300">สร้างห้อง หรือ เข้าร่วมดวล</h2>
                <p className="text-xs text-slate-400">ตั้งชื่อผู้เล่นและตรวจสอบเด็คที่เลือกก่อนเริ่มเกม</p>
              </div>

              {/* Player Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">ชื่อผู้เล่น</label>
                <div className="ui-pixel-input">
                  <input
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full bg-transparent text-white text-sm placeholder:text-slate-300/70 focus:outline-none"
                    placeholder="กรอกชื่อของคุณ"
                  />
                </div>
              </div>

              {/* Active Deck Summary (Compact, links to Deck Library) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">เด็คที่เลือกใช้งาน (30 ใบ)</label>
                <div className="ui-pixel-input flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-bold text-amber-200 text-sm truncate">
                      {activeDeck.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      {DECK_ARCHETYPE_LABEL[activeDeck.deckId] ?? activeDeck.deckId}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      playSound('menu-click');
                      setLobbyTab('decks');
                    }}
                    className="ui-pixel-btn-dark text-xs font-bold cursor-pointer hover:brightness-110 shrink-0"
                  >
                    เปลี่ยนเด็ค
                  </button>
                </div>
              </div>

              {/* Host / Join Actions */}
              <div className="pt-2 space-y-4">
                <button
                  onClick={handleCreateRoom}
                  className="w-full ui-pixel-btn font-bold text-sm transition cursor-pointer hover:brightness-95"
                >
                  สร้างห้องใหม่ (Host)
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-800" />
                  <span className="text-[11px] text-slate-500 font-semibold">หรือเข้าร่วมห้องเพื่อน</span>
                  <div className="flex-1 h-px bg-slate-800" />
                </div>

                <div className="flex gap-3 items-center">
                  <div className="flex-1 ui-pixel-input">
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="รหัสห้อง 4 ตัว"
                      maxLength={4}
                      className="w-full bg-transparent text-white uppercase tracking-widest text-sm placeholder:text-slate-300/70 focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={handleJoinRoom}
                    className="ui-pixel-btn-dark font-bold text-sm cursor-pointer hover:brightness-110 shrink-0"
                  >
                    เข้าร่วม
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        <RulebookModal open={rulebookOpen} onClose={() => setRulebookOpen(false)} />
        {deckBuilderOpen && (
          <DeckBuilderScreen
            initialDeck={editingDeck}
            initialDeckId={newDeckArchetype}
            onSave={handleSaveCustomDeck}
            onCancel={() => {
              setDeckBuilderOpen(false);
              setEditingDeck(null);
            }}
            onInspectCard={openInspectCard}
          />
        )}
        <CardInspectModal card={inspectCard} onClose={() => setInspectCard(null)} />
      </div>
    );
  }

  // ========================
  // GAME BOARD VIEW (MATCHING MOCKUP)
  // ========================
  const me = gameState.players[myIndex];
  const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;
  const opp = gameState.players[oppIndex];
  const isMyTurn = gameState.activePlayerIndex === myIndex && gameState.phase === 'playing';

  const activePending =
    gameState.pendingAbility && gameState.pendingAbility.playerIndex === myIndex
      ? gameState.pendingAbility
      : null;

  const handleSelectTargetUnit = (targetUnit: BoardUnit, isEnemy: boolean) => {
    if (!isMyTurn) return;

    if (activePending) {
      if (activePending.needsTarget === 'enemy_unit' && isEnemy) {
        playSound('card-play');
        socket.emit('resolve_pending_ability', { roomId, targetInstanceId: targetUnit.instanceId });
        setTargetingSnap(null);
      } else if (activePending.needsTarget === 'ally_unit' && !isEnemy) {
        playSound('card-play');
        socket.emit('resolve_pending_ability', { roomId, targetInstanceId: targetUnit.instanceId });
        setTargetingSnap(null);
      }
      return;
    }

    if (!targeting) return;

    const def = CARDS[targeting.card.defId];
    const nt = def.needsTarget;
    if (nt === 'enemy_unit' && isEnemy) {
      playSound(def.type === 'spell' ? 'spell-cast' : 'card-play');
      emitPlayCard(targeting.card, {
        slotIndex: targeting.slotIndex,
        targetInstanceId: targetUnit.instanceId,
      });
      setTargeting(null);
      setTargetingSnap(null);
    } else if (nt === 'ally_unit' && !isEnemy) {
      playSound(def.type === 'spell' ? 'spell-cast' : 'card-play');
      emitPlayCard(targeting.card, {
        slotIndex: targeting.slotIndex,
        targetInstanceId: targetUnit.instanceId,
      });
      setTargeting(null);
      setTargetingSnap(null);
    } else if (nt === 'ally_inherit_unit' && !isEnemy) {
      if (!getEffectiveUnit(gameState, myIndex, targetUnit).keywords.includes('สืบทอด')) {
        showCenterToast('ต้องเลือกยูนิตที่มีคีย์เวิร์ด "สืบทอด" เท่านั้น');
        return;
      }
      playSound(def.type === 'spell' ? 'spell-cast' : 'card-play');
      emitPlayCard(targeting.card, {
        slotIndex: targeting.slotIndex,
        targetInstanceId: targetUnit.instanceId,
      });
      setTargeting(null);
      setTargetingSnap(null);
    } else if (nt === 'ally_unit_2' && !isEnemy) {
      const already = targeting.selectedIds.includes(targetUnit.instanceId);
      const nextIds = already
        ? targeting.selectedIds.filter((id) => id !== targetUnit.instanceId)
        : [...targeting.selectedIds, targetUnit.instanceId];
      const allyCount = me.board.filter((u) => u !== null).length;
      const maxNeeded = Math.min(2, allyCount);
      if (!already && nextIds.length >= maxNeeded) {
        playSound('spell-cast');
        emitPlayCard(targeting.card, { targetInstanceIds: nextIds });
        setTargeting(null);
        setTargetingSnap(null);
      } else {
        playSound('menu-click');
        setTargeting({ ...targeting, selectedIds: nextIds });
      }
    }
  };

  const handleSelectTargetHandCard = (handCard: CardInstance, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isMyTurn) return;

    if (activePending) {
      if (
        activePending.needsTarget === 'hand_card' ||
        (activePending.needsTarget === 'hand_unit' && CARDS[handCard.defId]?.type === 'unit')
      ) {
        playSound('card-play');
        socket.emit('resolve_pending_ability', { roomId, targetInstanceId: handCard.instanceId });
        setTargetingHandSnap(null);
      }
      return;
    }

    if (!targeting) return;
    const def = CARDS[targeting.card.defId];
    if (
      (def.needsTarget === 'hand_card' ||
        (def.needsTarget === 'hand_unit' && CARDS[handCard.defId]?.type === 'unit')) &&
      handCard.instanceId !== targeting.card.instanceId
    ) {
      playSound('card-play');
      emitPlayCard(targeting.card, {
        slotIndex: targeting.slotIndex,
        targetInstanceId: handCard.instanceId,
      });
      setTargeting(null);
      setTargetingHandSnap(null);
    }
  };

  const targetingDef = activePending
    ? CARDS[activePending.unitDefId]
    : targeting
      ? CARDS[targeting.card.defId]
      : null;
  const targetingType = activePending ? activePending.needsTarget : targetingDef?.needsTarget;
  const isArrowTargeting = Boolean(targeting || (activePending && activePending.needsTarget !== 'deck_spell'));
  const targetingEndX = targetingSnap?.centerX ?? targetingHandSnap?.centerX ?? mousePos.x;
  const targetingEndY = targetingSnap?.centerY ?? targetingHandSnap?.centerY ?? mousePos.y;
  const isTargetingSnapped = Boolean(targetingSnap || targetingHandSnap);

  const attackEndX = attackDrag?.snappedTarget?.centerX ?? attackDrag?.x ?? 0;
  const attackEndY = attackDrag?.snappedTarget?.centerY ?? attackDrag?.y ?? 0;
  const isAttackSnapped = Boolean(attackDrag?.snappedTarget);

  const visibleHand = me.hand.filter((card) => targeting?.card.instanceId !== card.instanceId);

  // ===== Mana Gauge & Phase Button =====
  const PHASE_LABEL: Record<GameState['turnPhase'], string> = {
    main1: 'MAIN 1',
    battle: 'BATTLE',
    main2: 'MAIN 2',
  };
  const NEXT_PHASE_HINT: Record<GameState['turnPhase'], string> = {
    main1: 'กดเพื่อเข้าสู่เฟสต่อสู้ (Battle Phase)',
    battle: 'กดเพื่อเข้าสู่เฟสหลักที่ 2 (Main Phase 2)',
    main2: 'กดเพื่อจบเทิร์น',
  };
  const turnPhase = gameState.turnPhase ?? 'main1';
  const phaseHint =
    turnPhase === 'battle' && gameState.endTurnAfterBattle
      ? 'กดเพื่อจบเทิร์นทันที (ผลจากการ์ด 3.3)'
      : NEXT_PHASE_HINT[turnPhase];
  const canPressPhase =
    isMyTurn && !awaitingPhase && !isArrowTargeting && !deckSelect && !pointerDrag?.active && !attackDrag;
  const displayedMana = Math.max(0, me.mana - optimisticSpent);
  const canPreviewMana = isMyTurn && turnPhase !== 'battle' && optimisticSpent === 0;
  const previewCard: CardInstance | null = pointerDrag?.active
    ? pointerDrag.card
    : targeting
      ? targeting.card
      : deckSelect
        ? deckSelect.card
        : (me.hand.find((c) => c.instanceId === hoveredHandCardId) ?? null);
  const manaPreviewCost =
    canPreviewMana && previewCard ? getEffectiveManaCost(gameState, myIndex, previewCard) : null;

  const activeFieldDef = gameState.fieldZone ? CARDS[gameState.fieldZone.defId] : null;
  const tableTargeting =
    activePending && activePending.needsTarget !== 'deck_spell'
      ? { defId: activePending.unitDefId, selectedIds: [] }
      : targeting
        ? { defId: targeting.card.defId, selectedIds: targeting.selectedIds }
        : null;

  const dragProgress = pointerDrag?.active
    ? Math.min(1, Math.max(0, (pointerDrag.startY - pointerDrag.y) / (window.innerHeight * 0.38)))
    : 0;
  const dragScale = 1.22 - dragProgress * 0.32;
  const dragTiltX = pointerDrag?.active
    ? Math.max(-22, Math.min(22, -pointerDrag.vy * 1.1 + dragProgress * 14))
    : 0;
  const dragTiltY = pointerDrag?.active
    ? Math.max(-22, Math.min(22, pointerDrag.vx * 1.1))
    : 0;
  const dragTiltZ = pointerDrag?.active
    ? Math.max(-10, Math.min(10, pointerDrag.vx * 0.4))
    : 0;

  return (
    <div
      onClick={() => {
        if (targeting) {
          setTargeting(null);
          setTargetingSnap(null);
          setTargetingHandSnap(null);
        }
      }}
      onContextMenu={(e) => {
        if (targeting) {
          e.preventDefault();
          setTargeting(null);
          setTargetingSnap(null);
          setTargetingHandSnap(null);
        } else if (attackDrag) {
          e.preventDefault();
          setAttackDrag(null);
        }
      }}
      className="h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 relative select-none flex flex-col justify-between"
    >
      {/* 3D Table Arena & 3D Cards */}
      <TableArenaBg
        gameState={gameState}
        myIndex={myIndex}
        targeting={tableTargeting}
        attackDrag={
          attackDrag
            ? {
                attacker: attackDrag.attacker,
                x: attackDrag.x,
                y: attackDrag.y,
                snappedTarget: attackDrag.snappedTarget,
              }
            : null
        }
        targetingSnappedTarget={targetingSnap}
        dragState={
          pointerDrag?.active
            ? {
                x: pointerDrag.x,
                y: pointerDrag.y,
                cardType: CARDS[pointerDrag.card.defId].type,
              }
            : null
        }
        pendingUnitPlay={pendingUnitPlay}
        lungeEvent={lungeEvent}
        onSelectTargetUnit={handleSelectTargetUnit}
        onStartAttackDrag={(unit, screenX, screenY, e) => {
          setAttackDrag({
            attacker: unit,
            originX: screenX,
            originY: screenY,
            x: e.nativeEvent.clientX,
            y: e.nativeEvent.clientY,
            snappedTarget: null,
          });
        }}
        onInspectCard={openInspectCard}
        onRegisterDropResolver={registerDropResolver}
        onRegisterArrowTargetResolver={registerArrowTargetResolver}
        onCanvasBackgroundClick={() => {
          if (targeting) {
            setTargeting(null);
            setTargetingSnap(null);
            setTargetingHandSnap(null);
          }
        }}
      />

      {/* Center-Screen Toast */}
      {errorMsg && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 px-6 py-3 rounded-2xl bg-rose-950/95 border-2 border-rose-500 text-rose-100 text-sm font-bold shadow-2xl pointer-events-none">
          {errorMsg}
        </div>
      )}
      {isArrowTargeting && targetingDef && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-amber-950/95 border border-amber-400 text-amber-200 text-xs font-semibold flex items-center gap-3 shadow-lg">
          <span>
            {`เลือกเป้าหมายสำหรับ ${targetingDef.name}${
              targeting && targetingType === 'ally_unit_2'
                ? ` (${targeting.selectedIds.length}/${Math.min(2, me.board.filter(Boolean).length)})`
                : ''
            }`}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (activePending) {
                socket.emit('resolve_pending_ability', { roomId });
              } else {
                setTargeting(null);
              }
              setTargetingSnap(null);
              setTargetingHandSnap(null);
            }}
            className="underline text-amber-400 cursor-pointer"
          >
            {activePending ? 'ข้าม' : 'ยกเลิก'}
          </button>
        </div>
      )}

      {/* Attack Drag Arrow (with magnetic target snapping) */}
      {attackDrag && (
        <svg className="fixed inset-0 w-full h-full pointer-events-none z-40">
          <defs>
            <marker id="attack-arrowhead" markerWidth="11" markerHeight="8" refX="8" refY="4" orient="auto">
              <polygon points="0 0, 11 4, 0 8" fill={isAttackSnapped ? '#fbbf24' : '#f43f5e'} />
            </marker>
          </defs>
          <line
            x1={attackDrag.originX}
            y1={attackDrag.originY}
            x2={attackEndX}
            y2={attackEndY}
            stroke={isAttackSnapped ? '#fbbf24' : '#f43f5e'}
            strokeWidth={isAttackSnapped ? '5' : '4'}
            strokeDasharray={isAttackSnapped ? undefined : '10 6'}
            markerEnd="url(#attack-arrowhead)"
          />
          {isAttackSnapped && (
            <circle
              cx={attackEndX}
              cy={attackEndY}
              r="18"
              fill="rgba(251, 191, 36, 0.22)"
              stroke="#fbbf24"
              strokeWidth="3"
            />
          )}
        </svg>
      )}

      {/* Targeting Arrow & Center-Floating Card / Spell Icon (with magnetic target snapping) */}
      {isArrowTargeting && targetingDef && (
        <>
          <svg className="fixed inset-0 w-full h-full pointer-events-none z-40">
            <defs>
              <marker id="target-arrowhead" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#fbbf24" />
              </marker>
            </defs>
            <line
              x1={window.innerWidth / 2}
              y1={window.innerHeight / 2}
              x2={targetingEndX}
              y2={targetingEndY}
              stroke="#fbbf24"
              strokeWidth={isTargetingSnapped ? '5' : '4'}
              strokeDasharray={isTargetingSnapped ? undefined : '8 6'}
              markerEnd="url(#target-arrowhead)"
            />
            {isTargetingSnapped && (
              <circle
                cx={targetingEndX}
                cy={targetingEndY}
                r="16"
                fill="rgba(251, 191, 36, 0.22)"
                stroke="#fbbf24"
                strokeWidth="3"
              />
            )}
          </svg>
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none">
            {targetingDef.type === 'unit' ? (
              <div className="shadow-[0_0_35px_rgba(251,191,36,0.65)] rounded-xl">
                <CardView defId={targetingDef.id} compact />
              </div>
            ) : (
              <div className="w-20 h-20 rounded-full border-4 border-amber-400 overflow-hidden shadow-[0_0_35px_rgba(251,191,36,0.8)] bg-slate-900">
                <img
                  src={targetingDef.image}
                  alt={targetingDef.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* TOP: Turn/Field Status Pill (Left) & Grimoire Log + Settings (Right) */}
      <div className="relative z-10 flex justify-between items-start h-16 sm:h-20 pointer-events-none">
        {/* Top-Left: Compact Turn, Phase & Field Zone Status Pill */}
        <div className="mt-3 ml-4 flex flex-wrap items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0b0e17]/90 border border-amber-500/35 shadow-lg backdrop-blur-sm text-xs">
            <span className="font-display font-bold text-amber-300">
              เทิร์น {gameState.turnNumber}
            </span>
            <span className="text-slate-600">|</span>
            <span
              className={`font-bold px-2 py-0.5 rounded-md ${
                isMyTurn
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
            >
              {isMyTurn ? 'เทิร์นคุณ' : `เทิร์น ${opp.name}`}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 font-bold tracking-wide text-amber-200">
              {PHASE_LABEL[turnPhase]}
              {gameState.endTurnAfterBattle ? ' • จบเทิร์นหลังสู้' : ''}
            </span>
          </div>

          {activeFieldDef && gameState.fieldZone && (
            <button
              type="button"
              onClick={() => openInspectCard(activeFieldDef)}
              title={activeFieldDef.description}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-950/85 border border-purple-400/45 hover:border-amber-300 text-xs text-purple-100 shadow-lg backdrop-blur-sm cursor-pointer transition"
            >
              <span className="font-bold text-amber-300">สนาม: {activeFieldDef.name}</span>
              <span className="text-[11px] text-purple-200/80">
                ({gameState.fieldZone.ownerIndex === myIndex ? 'เรา' : 'คู่แข่ง'})
              </span>
              <span className="hidden xl:inline text-[11px] text-slate-300 max-w-xs truncate">
                — {activeFieldDef.description}
              </span>
            </button>
          )}
        </div>

        {/* Top-Right: Grimoire Log Toggle + Settings Icon */}
        <div className="mt-3 mr-4 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                playSound('menu-click');
                setLogOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer shadow-lg transition ${
                logOpen
                  ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                  : 'bg-[#0b0e17]/90 border-slate-700 hover:border-amber-400 text-slate-200'
              }`}
              title="บันทึกเหตุการณ์การดวล (Match Log)"
            >
              <ScrollText className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">บันทึก</span>
              <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-amber-300">
                {gameState.logs.length}
              </span>
            </button>

            <button
              onClick={() => {
                playSound('menu-click');
                setSettingsOpen(true);
              }}
              className="p-2.5 rounded-xl bg-[#0b0e17]/90 border border-slate-700 hover:border-amber-400 text-slate-200 cursor-pointer shadow-lg"
              title="ตั้งค่า & กติกา"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>

          {logOpen && (
            <div className="w-72 sm:w-80 max-h-64 flex flex-col rounded-xl bg-[#0b0e17]/95 border border-amber-500/40 shadow-2xl backdrop-blur-md overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-950/70">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <ScrollText className="w-3.5 h-3.5" />
                  Grimoire Match Log
                </span>
                <button
                  onClick={() => setLogOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 text-[11px] leading-snug">
                {gameState.logs.length === 0 ? (
                  <div className="text-slate-500 text-center py-4">ยังไม่มีเหตุการณ์</div>
                ) : (
                  gameState.logs.map((entry, idx) => (
                    <div
                      key={idx}
                      className={`px-2 py-1 rounded-lg border ${
                        idx === 0
                          ? 'bg-amber-950/35 border-amber-500/30 text-amber-100 font-semibold'
                          : 'bg-slate-900/60 border-slate-800/80 text-slate-300'
                      }`}
                    >
                      {entry}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE: Left (empty) | Center (3D Table Cards) | Right (Mana Gauge + Phase Button) */}
      <div className="relative z-10 flex-1 flex items-center justify-end pl-4 pr-[6%] gap-4 pointer-events-none">
        {/* RIGHT: Curved Mana Gauge with Phase Button in its center */}
        <div className="flex flex-col items-center z-10 pointer-events-auto">
          <ManaGauge
            mana={displayedMana}
            maxMana={me.maxMana}
            previewCost={manaPreviewCost}
            phaseLabel={PHASE_LABEL[turnPhase]}
            canPress={canPressPhase}
            buttonTitle={isMyTurn ? phaseHint : 'เทิร์นคู่แข่ง'}
            onPress={() => {
              playSound('menu-click');
              setAwaitingPhase(true);
              socket.emit('advance_phase', { roomId });
            }}
          />
        </div>
      </div>

      {/* BOTTOM: Fanned Half-hidden Hover/Drag Hand (Center) */}
      <div className="relative z-10 flex justify-center items-end h-28 sm:h-32 pointer-events-none">
        <div
          className={`group pointer-events-auto flex items-end justify-center px-24 pb-0 pt-6 ${
            isArrowTargeting && (targetingType === 'hand_card' || targetingType === 'hand_unit') ? 'z-30' : ''
          }`}
        >
          {visibleHand.map((card, idx) => {
            const cost = getEffectiveManaCost(gameState, myIndex, card);
            const isBeingDragged = Boolean(pointerDrag?.active && pointerDrag.card.instanceId === card.instanceId);
            const isHandTarget = Boolean(
              isArrowTargeting &&
                (targetingType === 'hand_card' ||
                  (targetingType === 'hand_unit' && CARDS[card.defId]?.type === 'unit'))
            );
            const isDimmed = Boolean(isArrowTargeting && !isHandTarget);
            const isSnappedTarget = targetingHandSnap?.instanceId === card.instanceId;

            const n = visibleHand.length;
            const mid = (n - 1) / 2;
            const offset = idx - mid;
            const stepDeg = Math.min(4.8, 22 / Math.max(1, n));
            const fanAngleDeg = offset * stepDeg;
            const fanOffsetY = offset * offset * 3.8;
            const overlapPx = idx === 0 ? 0 : n > 5 ? -22 : -12;

            return (
              <HandCard
                key={card.instanceId}
                card={card}
                manaCost={cost}
                isBeingDragged={isBeingDragged}
                isHandTarget={isHandTarget}
                isSnappedTarget={isSnappedTarget}
                isDimmed={isDimmed}
                fanAngleDeg={fanAngleDeg}
                fanOffsetY={fanOffsetY}
                overlapPx={overlapPx}
                cardRef={(el) => {
                  handCardRefs.current[card.instanceId] = el;
                }}
                onHoverChange={(hovering) =>
                  setHoveredHandCardId((prev) =>
                    hovering ? card.instanceId : prev === card.instanceId ? null : prev
                  )
                }
                onPointerStart={(c, e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const centerX = rect.left + rect.width / 2;
                  const centerY = rect.top + rect.height / 2;
                  beginPointerDrag({
                    card: c,
                    startX: e.clientX,
                    startY: e.clientY,
                    offsetX: e.clientX - centerX,
                    offsetY: e.clientY - centerY,
                    x: e.clientX,
                    y: e.clientY,
                    vx: 0,
                    vy: 0,
                    active: false,
                  });
                }}
                onSelectTarget={handleSelectTargetHandCard}
                onRightClick={openInspectCard}
              />
            );
          })}
        </div>
      </div>

      {/* Floating Card Following Mouse During Pointer Drag (3D perspective tilt leaving hand) */}
      {pointerDrag?.active && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: pointerDrag.x - pointerDrag.offsetX,
            top: pointerDrag.y - pointerDrag.offsetY,
            transform: `perspective(900px) translate(-50%, -50%) scale(${dragScale.toFixed(3)}) rotateX(${dragTiltX.toFixed(2)}deg) rotateY(${dragTiltY.toFixed(2)}deg) rotateZ(${dragTiltZ.toFixed(2)}deg)`,
            filter: `drop-shadow(0 ${Math.round(14 + dragProgress * 18)}px ${Math.round(18 + dragProgress * 16)}px rgba(0,0,0,0.72))`,
          }}
        >
          <CardView
            defId={pointerDrag.card.defId}
            manaCost={getEffectiveManaCost(gameState, myIndex, pointerDrag.card)}
            compact
          />
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full max-w-xs ui-pixel-panel space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-amber-300">ตั้งค่า</h3>
              <button onClick={() => setSettingsOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              onClick={() => {
                playSound('menu-click');
                setSettingsOpen(false);
                setRulebookOpen(true);
              }}
              className="w-full ui-pixel-btn-dark flex items-center gap-2 py-1 text-sm font-semibold cursor-pointer hover:brightness-110"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              คู่มือกติกา
            </button>
            <button
              onClick={toggleMute}
              className="w-full ui-pixel-btn-dark flex items-center gap-2 py-1 text-sm font-semibold cursor-pointer hover:brightness-110"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              {muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
            </button>
          </div>
        </div>
      )}

      {/* Deck Selection Modal (e.g. การ์ด 1.3 or การ์ด 3.2 re-trigger) */}
      {(deckSelect || (activePending && activePending.needsTarget === 'deck_spell')) && (
        <DeckSelectModal
          cards={me.deck.filter((c) => CARDS[c.defId].type === 'spell')}
          title={`เลือกการ์ดเวทจากในเด็ค (${CARDS[activePending ? activePending.unitDefId : deckSelect!.card.defId].name})`}
          onInspectCard={openInspectCard}
          onConfirm={(selectedId) => {
            playSound('deck-square-up');
            if (activePending) {
              socket.emit('resolve_pending_ability', { roomId, targetInstanceId: selectedId });
            } else if (deckSelect) {
              emitPlayCard(deckSelect.card, {
                slotIndex: deckSelect.slotIndex,
                targetInstanceId: selectedId,
              });
              setDeckSelect(null);
            }
          }}
          onCancel={() => {
            playSound('menu-click');
            if (activePending) {
              socket.emit('resolve_pending_ability', { roomId });
            } else {
              setDeckSelect(null);
            }
          }}
        />
      )}

      {/* Quiz Modal */}
      {gameState.phase === 'quiz' && gameState.quiz && (
        <QuizModal
          quiz={gameState.quiz}
          myPlayerIndex={myIndex}
          onAnswer={(choiceIndex) => socket.emit('answer_quiz', { roomId, choiceIndex })}
          onTimeout={() => socket.emit('quiz_timeout', { roomId })}
        />
      )}

      {/* Card Inspect Modal */}
      <CardInspectModal card={inspectCard} onClose={() => setInspectCard(null)} />

      {/* Rulebook Modal */}
      <RulebookModal open={rulebookOpen} onClose={() => setRulebookOpen(false)} />

      {/* Victory / Defeat Overlay */}
      {gameState.phase === 'ended' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="ui-pixel-panel text-center space-y-4 max-w-sm w-full">
            <div className="text-4xl">{gameState.winnerIndex === myIndex ? '🏆' : '💀'}</div>
            <h2 className="text-2xl font-display font-bold text-amber-300">
              {gameState.winnerIndex === myIndex ? 'คุณเป็นฝ่ายชนะ!' : 'คุณพ่ายแพ้'}
            </h2>
            <button
              onClick={() => {
                playSound('menu-click');
                socket.emit('leave_room', { roomId });
                setGameState(null);
                setRoomId(null);
                setMyIndex(null);
                setLogOpen(false);
              }}
              className="w-full ui-pixel-btn py-1.5 font-bold cursor-pointer hover:brightness-95"
            >
              กลับสู่หน้าหลัก
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
