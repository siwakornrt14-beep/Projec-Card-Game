import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Filter, GripVertical, Minus, Plus, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { CARDS, DECK_ARCHETYPE_LABEL, getDeckPoolIds } from '../data/cards';
import { CardDefinition, CardType, CustomDeck, DeckId } from '../types/game';
import { getDeckTotalCount } from '../utils/deckStorage';
import { CardView } from './CardView';
import { playSound } from '../utils/sound';

interface DeckBuilderScreenProps {
  initialDeck?: CustomDeck | null;
  initialDeckId?: DeckId;
  onSave: (deck: CustomDeck) => void;
  onCancel: () => void;
  onInspectCard: (def: CardDefinition) => void;
}

const MAX_DECK_SIZE = 30;
const MAX_COPIES = 3;

export const DeckBuilderScreen: React.FC<DeckBuilderScreenProps> = ({
  initialDeck,
  initialDeckId = 'deck2',
  onSave,
  onCancel,
  onInspectCard,
}) => {
  const [deckName, setDeckName] = useState(
    initialDeck ? (initialDeck.isPreset ? `${initialDeck.name} (สำเนา)` : initialDeck.name) : 'เด็คใหม่ของฉัน'
  );
  const deckPool: DeckId = initialDeck?.deckId ?? initialDeckId;
  const [cards, setCards] = useState<Record<string, number>>(() =>
    initialDeck ? { ...initialDeck.cards } : {}
  );

  // Filters
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<CardType | 'all'>('all');
  const [manaFilter, setManaFilter] = useState<number | 'all'>('all');

  // 3D Pointer Drag & Drop state (matches HandCard 3D drag feel)
  const deckPanelRef = useRef<HTMLElement | null>(null);
  const poolPanelRef = useRef<HTMLElement | null>(null);
  type DeckPointerDrag = {
    kind: 'pool' | 'deck';
    defId: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    active: boolean;
  };
  const [pointerDrag, setPointerDrag] = useState<DeckPointerDrag | null>(null);
  const pointerDragRef = useRef<DeckPointerDrag | null>(null);
  const [hoverZone, setHoverZone] = useState<'deck' | 'pool' | null>(null);

  const beginPointerDrag = useCallback((drag: DeckPointerDrag) => {
    pointerDragRef.current = drag;
    setPointerDrag(drag);
  }, []);

  const totalCount = useMemo(() => getDeckTotalCount(cards), [cards]);

  const poolCardIds = getDeckPoolIds(deckPool);

  const filteredPoolCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return poolCardIds
      .map((id) => CARDS[id])
      .filter((def): def is CardDefinition => {
        if (!def) return false;
        if (typeFilter !== 'all' && def.type !== typeFilter) return false;
        if (manaFilter !== 'all') {
          if (manaFilter === 5 ? def.manaCost < 5 : def.manaCost !== manaFilter) return false;
        }
        if (q) {
          const hay = `${def.name} ${def.description} ${def.keywords.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.manaCost - b.manaCost || a.name.localeCompare(b.name, 'th'));
  }, [poolCardIds, typeFilter, manaFilter, searchQuery]);

  const deckEntries = useMemo(() => {
    return Object.entries(cards)
      .filter(([, count]) => count > 0)
      .map(([defId, count]) => ({ def: CARDS[defId], count }))
      .filter((item): item is { def: CardDefinition; count: number } => Boolean(item.def))
      .sort((a, b) => a.def.manaCost - b.def.manaCost || a.def.name.localeCompare(b.def.name, 'th'));
  }, [cards]);

  const manaCurve = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4, 5+
    for (const { def, count } of deckEntries) {
      const idx = Math.min(5, Math.max(0, def.manaCost));
      counts[idx] += count;
    }
    return counts;
  }, [deckEntries]);

  const maxCurve = Math.max(1, ...manaCurve);

  const addCard = useCallback((defId: string) => {
    const def = CARDS[defId];
    if (!def || def.deckId !== deckPool) return;
    const current = cards[defId] ?? 0;
    if (current >= MAX_COPIES || totalCount >= MAX_DECK_SIZE) {
      playSound('card-invalid-drop');
      return;
    }
    playSound('menu-click');
    setCards((prev) => ({ ...prev, [defId]: current + 1 }));
  }, [cards, deckPool, totalCount]);

  const removeCard = useCallback((defId: string) => {
    const current = cards[defId] ?? 0;
    if (current <= 0) return;
    playSound('menu-click');
    setCards((prev) => {
      const next = { ...prev };
      if (current <= 1) {
        delete next[defId];
      } else {
        next[defId] = current - 1;
      }
      return next;
    });
  }, [cards]);

  const handleAutoFill = () => {
    playSound('menu-click');
    const next: Record<string, number> = { ...cards };
    let total = getDeckTotalCount(next);
    for (const id of poolCardIds) {
      while (total < MAX_DECK_SIZE && (next[id] ?? 0) < MAX_COPIES) {
        next[id] = (next[id] ?? 0) + 1;
        total++;
      }
      if (total >= MAX_DECK_SIZE) break;
    }
    setCards(next);
  };

  const handleConfirm = () => {
    if (totalCount !== MAX_DECK_SIZE || !deckName.trim()) {
      playSound('card-invalid-drop');
      return;
    }
    playSound('menu-click');
    const id =
      initialDeck && !initialDeck.isPreset
        ? initialDeck.id
        : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onSave({
      id,
      name: deckName.trim(),
      deckId: deckPool,
      cards,
      isPreset: false,
    });
  };

  const canSave = totalCount === MAX_DECK_SIZE && deckName.trim().length > 0;

  const isPointerDragging = pointerDrag !== null;

  useEffect(() => {
    if (!isPointerDragging) return;

    const getZoneAt = (clientX: number, clientY: number): 'deck' | 'pool' | null => {
      const deckRect = deckPanelRef.current?.getBoundingClientRect();
      if (
        deckRect &&
        clientX >= deckRect.left &&
        clientX <= deckRect.right &&
        clientY >= deckRect.top &&
        clientY <= deckRect.bottom
      ) {
        return 'deck';
      }
      const poolRect = poolPanelRef.current?.getBoundingClientRect();
      if (
        poolRect &&
        clientX >= poolRect.left &&
        clientX <= poolRect.right &&
        clientY >= poolRect.top &&
        clientY <= poolRect.bottom
      ) {
        return 'pool';
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      setPointerDrag((prev) => {
        if (!prev) return null;
        const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
        const active = prev.active || dist > 8;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        if (active) {
          const z = getZoneAt(e.clientX, e.clientY);
          setHoverZone(
            (prev.kind === 'pool' && z === 'deck') || (prev.kind === 'deck' && z === 'pool') ? z : null
          );
        }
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
      setHoverZone(null);
      if (!current) return;

      const wasActive =
        current.active || Math.hypot(e.clientX - current.startX, e.clientY - current.startY) > 8;
      if (!wasActive) {
        // Treat as normal click when pointer barely moved
        if (current.kind === 'pool') {
          addCard(current.defId);
        } else {
          removeCard(current.defId);
        }
        return;
      }

      const dropZone = getZoneAt(e.clientX, e.clientY);
      if (current.kind === 'pool' && dropZone === 'deck') {
        addCard(current.defId);
      } else if (current.kind === 'deck' && dropZone === 'pool') {
        removeCard(current.defId);
      }
    };

    const onCancelDrag = () => {
      pointerDragRef.current = null;
      setPointerDrag(null);
      setHoverZone(null);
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
  }, [isPointerDragging, addCard, removeCard]);

  const dragTiltX = pointerDrag?.active
    ? Math.max(-24, Math.min(24, -pointerDrag.vy * 1.15 + 8))
    : 0;
  const dragTiltY = pointerDrag?.active
    ? Math.max(-24, Math.min(24, pointerDrag.vx * 1.15))
    : 0;
  const dragTiltZ = pointerDrag?.active
    ? Math.max(-12, Math.min(12, pointerDrag.vx * 0.45))
    : 0;

  return (
    <div className="fixed inset-0 z-40 flex flex-col text-slate-100 select-none overflow-hidden">
      <div className="ui-menu-bg" aria-hidden="true" />
      {/* Top Bar */}
      <header className="relative z-10 shrink-0 border-b border-slate-800/80 bg-black/70 backdrop-blur-sm px-5 py-3.5 flex flex-wrap items-center gap-4 shadow-lg">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              playSound('menu-click');
              setShowFilters((v) => !v);
            }}
            className={`flex items-center gap-2 py-0.5 text-sm font-semibold cursor-pointer transition ${
              showFilters || typeFilter !== 'all' || manaFilter !== 'all'
                ? 'ui-pixel-btn-active'
                : 'ui-pixel-btn'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>ตัวกรอง</span>
          </button>

          {/* Search Bar */}
          <div className="ui-pixel-input relative w-64 sm:w-80 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-200 shrink-0 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นชื่อการ์ด หรือความสามารถ..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-300/70 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Locked Archetype Badge (No cross-archetype mixing) */}
        <div className="ml-auto ui-pixel-input text-xs font-bold text-amber-300">
          {DECK_ARCHETYPE_LABEL[deckPool]}
        </div>
      </header>

      {/* Expandable Filter Row */}
      {showFilters && (
        <div className="shrink-0 bg-slate-900/80 border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-semibold mr-1">ประเภท:</span>
            {(['all', 'unit', 'spell', 'field'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  typeFilter === t
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t === 'all' ? 'ทั้งหมด' : t === 'unit' ? 'ยูนิต' : t === 'spell' ? 'เวท' : 'พื้นที่'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-semibold mr-1">Mana:</span>
            {(['all', 1, 2, 3, 4, 5] as const).map((m) => (
              <button
                key={String(m)}
                onClick={() => setManaFilter(m)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  manaFilter === m
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {m === 'all' ? 'ทั้งหมด' : m === 5 ? '5+' : m}
              </button>
            ))}
          </div>

          {(typeFilter !== 'all' || manaFilter !== 'all' || searchQuery) && (
            <button
              onClick={() => {
                setTypeFilter('all');
                setManaFilter('all');
                setSearchQuery('');
              }}
              className="ml-auto flex items-center gap-1 text-slate-400 hover:text-amber-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ล้างตัวกรอง
            </button>
          )}
        </div>
      )}

      {/* Main Content: Left Deck Sidebar + Right 4-Col Card Grid */}
      <div className="relative z-10 flex-1 flex min-h-0">
        {/* Left Sidebar: Deck List (9-Slice Panel) */}
        <aside
          ref={deckPanelRef}
          className={`w-76 sm:w-84 shrink-0 ui-pixel-panel flex flex-col transition-colors ${
            hoverZone === 'deck'
              ? 'ring-2 ring-inset ring-amber-400/70'
              : ''
          }`}
        >
          {/* Deck Name Input + Counter */}
          <div className="pb-3 border-b border-slate-800 space-y-2.5">
            <div className="ui-pixel-input">
              <input
                type="text"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                placeholder="ใส่ชื่อเด็ค..."
                maxLength={36}
                className="w-full bg-transparent text-sm font-bold text-amber-200 placeholder:text-slate-300/70 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-bold px-2.5 py-0.5 rounded-full ${
                  totalCount === MAX_DECK_SIZE
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {totalCount} / {MAX_DECK_SIZE} ใบ
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAutoFill}
                  title="เติมการ์ดให้ครบ 30 ใบอัตโนมัติ"
                  className="flex items-center gap-1 text-sky-300 hover:text-sky-200 cursor-pointer font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  เติมให้ครบ
                </button>
                {totalCount > 0 && (
                  <button
                    onClick={() => setCards({})}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer font-semibold"
                  >
                    ล้าง
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Scrollable Deck Card List */}
          <div className="flex-1 overflow-y-auto py-3 px-1 space-y-2">
            {deckEntries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 text-slate-500 text-xs space-y-2">
                <p className="font-semibold text-slate-400">ยังไม่มีการ์ดในเด็ค</p>
                <p>คลิกหรือลากการ์ดจากด้านขวามาใส่ในช่องนี้ (ครบ 30 ใบ, ซ้ำได้สูงสุด 3 ใบต่อแบบ)</p>
              </div>
            ) : (
              deckEntries.map(({ def, count }) => {
                const isDraggingThis =
                  pointerDrag?.active && pointerDrag.kind === 'deck' && pointerDrag.defId === def.id;
                return (
                  <div
                    key={def.id}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      if ((e.target as HTMLElement).closest('button')) return;
                      e.preventDefault();
                      beginPointerDrag({
                        kind: 'deck',
                        defId: def.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        x: e.clientX,
                        y: e.clientY,
                        vx: 0,
                        vy: 0,
                        active: false,
                      });
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onInspectCard(def);
                    }}
                    title="คลิก หรือ ลากออก เพื่อลดการ์ด 1 ใบ (คลิกขวาดูรายละเอียด)"
                    className={`group relative flex items-center justify-between h-10 px-2.5 rounded-lg border border-slate-700/80 bg-slate-950/90 hover:border-rose-400/70 cursor-grab active:cursor-grabbing overflow-hidden transition touch-none ${
                      isDraggingThis ? 'opacity-45 ring-1 ring-rose-400/50' : ''
                    }`}
                  >
                  {/* Subtle card art background strip (LoR style) */}
                  <img
                    src={def.image}
                    alt=""
                    className="absolute right-0 top-0 h-full w-2/3 object-cover opacity-25 group-hover:opacity-35 pointer-events-none"
                    style={{
                      maskImage: 'linear-gradient(to left, rgba(0,0,0,1), transparent)',
                      WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1), transparent)',
                    }}
                  />

                  <div className="relative flex items-center gap-2 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow">
                      {def.manaCost}
                    </span>
                    <span className="text-xs font-bold text-slate-100 truncate">{def.name}</span>
                  </div>

                  <div className="relative flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addCard(def.id);
                      }}
                      disabled={count >= MAX_COPIES || totalCount >= MAX_DECK_SIZE}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeCard(def.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-sm font-black text-amber-300">{count}</span>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* Mini Mana Curve (Clickable Filter) */}
          <div className="px-3.5 py-2.5 border-t border-slate-800 bg-slate-950/60">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span className="font-semibold">กราฟมานา (คลิกเพื่อกรอง)</span>
              {manaFilter !== 'all' && (
                <button
                  onClick={() => setManaFilter('all')}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  แสดงทั้งหมด
                </button>
              )}
            </div>
            <div className="grid grid-cols-6 gap-1.5 h-12 items-end">
              {manaCurve.map((val, idx) => {
                const targetMana = idx === 5 ? 5 : idx;
                const active = manaFilter === targetMana;
                return (
                  <button
                    key={idx}
                    onClick={() => setManaFilter(active ? 'all' : targetMana)}
                    className="flex flex-col items-center gap-0.5 h-full justify-end cursor-pointer group"
                  >
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t transition-all ${
                          active
                            ? 'bg-amber-400'
                            : 'bg-sky-500/60 group-hover:bg-sky-400'
                        }`}
                        style={{ height: `${Math.max(10, Math.round((val / maxCurve) * 100))}%` }}
                      />
                    </div>
                    <span className={`text-[10px] font-bold ${active ? 'text-amber-300' : 'text-slate-400'}`}>
                      {idx === 5 ? '5+' : idx}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Confirm / Cancel Buttons */}
          <div className="pt-3 border-t border-slate-800 flex gap-2.5">
            <button
              onClick={handleConfirm}
              disabled={!canSave}
              className="flex-1 ui-pixel-btn py-1 font-bold text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              ตกลง
            </button>
            <button
              onClick={() => {
                playSound('menu-click');
                onCancel();
              }}
              className="flex-1 ui-pixel-btn-dark py-1 font-semibold text-sm cursor-pointer hover:brightness-110 transition"
            >
              ยกเลิก
            </button>
          </div>
        </aside>

        {/* Right Main Area: 4-Column Card Grid */}
        <main
          ref={poolPanelRef}
          className={`flex-1 overflow-y-auto p-6 sm:p-8 transition-colors ${
            hoverZone === 'pool' ? 'bg-rose-950/15 ring-2 ring-inset ring-rose-400/40' : ''
          }`}
        >
          {hoverZone === 'pool' && (
            <div className="mb-3 text-center text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-lg py-1.5">
              ปล่อยการ์ดที่นี่เพื่อนำออกจากเด็ค
            </div>
          )}

          {filteredPoolCards.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm">
              {poolCardIds.length === 0
                ? `ยังไม่มีการ์ดใน ${DECK_ARCHETYPE_LABEL[deckPool]}`
                : 'ไม่พบการ์ดที่ตรงกับตัวกรอง'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 sm:gap-7 justify-items-center">
              {filteredPoolCards.map((def) => {
                const count = cards[def.id] ?? 0;
                const maxed = count >= MAX_COPIES || totalCount >= MAX_DECK_SIZE;
                const isDraggingThis =
                  pointerDrag?.active && pointerDrag.kind === 'pool' && pointerDrag.defId === def.id;
                return (
                  <div
                    key={def.id}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || maxed) return;
                      e.preventDefault();
                      beginPointerDrag({
                        kind: 'pool',
                        defId: def.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        x: e.clientX,
                        y: e.clientY,
                        vx: 0,
                        vy: 0,
                        active: false,
                      });
                    }}
                    className={`flex flex-col items-center gap-2 touch-none ${
                      isDraggingThis ? 'opacity-35 scale-95 transition-all' : ''
                    }`}
                  >
                    <CardView
                      defId={def.id}
                      disabled={maxed && count === 0}
                      selected={count > 0}
                      onRightClick={onInspectCard}
                    />
                    {/* Copy pips (3 dots like LoR) */}
                    <div className="flex items-center gap-1.5">
                      {[0, 1, 2].map((pip) => (
                        <span
                          key={pip}
                          className={`w-2.5 h-2.5 rounded-full border transition ${
                            pip < count
                              ? 'bg-amber-400 border-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                              : 'bg-slate-900 border-slate-600'
                          }`}
                        />
                      ))}
                      <span className="text-[11px] font-bold text-slate-400 ml-1">
                        {count}/{MAX_COPIES}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Floating 3D Card Following Mouse During Drag (like HandCard) */}
      {pointerDrag?.active && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: pointerDrag.x,
            top: pointerDrag.y,
            transform: `perspective(900px) translate(-50%, -50%) scale(1.1) rotateX(${dragTiltX.toFixed(2)}deg) rotateY(${dragTiltY.toFixed(2)}deg) rotateZ(${dragTiltZ.toFixed(2)}deg)`,
            filter:
              pointerDrag.kind === 'deck' && hoverZone === 'pool'
                ? 'drop-shadow(0 20px 26px rgba(244,63,94,0.65))'
                : pointerDrag.kind === 'pool' && hoverZone === 'deck'
                  ? 'drop-shadow(0 20px 26px rgba(251,191,36,0.65))'
                  : 'drop-shadow(0 20px 24px rgba(0,0,0,0.75))',
          }}
        >
          <CardView defId={pointerDrag.defId} />
        </div>
      )}
    </div>
  );
};
