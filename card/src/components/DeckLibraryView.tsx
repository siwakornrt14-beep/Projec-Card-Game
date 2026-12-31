import React, { useState } from 'react';
import { ArrowLeft, Check, Layers, Pencil, Plus, Shield, Sparkles, Swords, Trash2, X } from 'lucide-react';
import { CARDS, DECK_ARCHETYPE_LABEL } from '../data/cards';
import { CustomDeck, DeckId } from '../types/game';
import { playSound } from '../utils/sound';

interface DeckLibraryViewProps {
  decks: CustomDeck[];
  selectedDeckId: string;
  onSelectDeck: (id: string) => void;
  onCreateNew: (deckId: DeckId) => void;
  onEditDeck: (deck: CustomDeck) => void;
  onDeleteDeck: (id: string) => void;
  onBack?: () => void;
}

function getDeckBreakdown(cards: Record<string, number>) {
  let units = 0;
  let spells = 0;
  let fields = 0;
  for (const [defId, qty] of Object.entries(cards)) {
    const def = CARDS[defId];
    if (!def) continue;
    if (def.type === 'unit') units += qty;
    else if (def.type === 'spell') spells += qty;
    else if (def.type === 'field') fields += qty;
  }
  return { units, spells, fields, total: units + spells + fields };
}

export const DeckLibraryView: React.FC<DeckLibraryViewProps> = ({
  decks,
  selectedDeckId,
  onSelectDeck,
  onCreateNew,
  onEditDeck,
  onDeleteDeck,
  onBack,
}) => {
  const [pickArchetypeOpen, setPickArchetypeOpen] = useState(false);

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {/* Header Row */}
      <div className="ui-pixel-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-amber-300 flex items-center gap-2">
            <Layers className="w-6 h-6" />
            คลังเด็คของคุณ
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            เลือกเด็ค 30 ใบสำหรับใช้ดวล หรือสร้างเด็คใหม่ (ซ้ำได้สูงสุด 3 ใบต่อแบบ)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onBack && (
            <button
              onClick={() => {
                playSound('menu-click');
                onBack();
              }}
              className="ui-pixel-btn-dark flex items-center justify-center gap-1.5 text-sm font-bold cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าหลัก
            </button>
          )}
          <button
            onClick={() => {
              playSound('menu-click');
              setPickArchetypeOpen(true);
            }}
            className="ui-pixel-btn flex items-center justify-center gap-2 text-sm font-bold cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            สร้างเด็คใหม่
          </button>
        </div>
      </div>

      {/* Deck Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {decks.map((deck) => {
          const isSelected = deck.id === selectedDeckId;
          const stats = getDeckBreakdown(deck.cards);
          const archetypeLabel = DECK_ARCHETYPE_LABEL[deck.deckId] ?? deck.deckId;

          return (
            <div
              key={deck.id}
              className={`ui-pixel-panel flex flex-col justify-between gap-5 transition ${
                isSelected ? 'ring-2 ring-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.18)]' : ''
              }`}
            >
              {/* Deck Header */}
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base sm:text-lg font-bold text-amber-200 truncate">
                      {deck.name}
                    </h3>
                    <div className="text-xs font-semibold text-slate-300">
                      {archetypeLabel}
                    </div>
                  </div>
                </div>

                {/* Card Type Breakdown */}
                <div className="grid grid-cols-3 gap-2.5 pt-2">
                  <div className="ui-pixel-deck-stat text-center">
                    <div className="text-[11px] text-slate-200 font-semibold flex items-center justify-center gap-1">
                      <Swords className="w-3 h-3 text-sky-300" />
                      ยูนิต
                    </div>
                    <div className="text-sm font-extrabold text-white mt-0.5">{stats.units} ใบ</div>
                  </div>
                  <div className="ui-pixel-deck-stat text-center">
                    <div className="text-[11px] text-slate-200 font-semibold flex items-center justify-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      เวท
                    </div>
                    <div className="text-sm font-extrabold text-white mt-0.5">{stats.spells} ใบ</div>
                  </div>
                  <div className="ui-pixel-deck-stat text-center">
                    <div className="text-[11px] text-slate-200 font-semibold flex items-center justify-center gap-1">
                      <Shield className="w-3 h-3 text-emerald-300" />
                      พื้นที่
                    </div>
                    <div className="text-sm font-extrabold text-white mt-0.5">{stats.fields} ใบ</div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800/80">
                <button
                  onClick={() => {
                    playSound('menu-click');
                    onSelectDeck(deck.id);
                  }}
                  disabled={isSelected}
                  className={`flex-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold cursor-pointer transition ${
                    isSelected
                      ? 'ui-pixel-btn-active cursor-default'
                      : 'ui-pixel-btn'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {isSelected ? 'กำลังใช้งาน' : 'เลือกใช้เด็คนี้'}
                </button>

                <button
                  onClick={() => {
                    playSound('menu-click');
                    onEditDeck(deck);
                  }}
                  title="แก้ไขเด็ค"
                  className="ui-pixel-btn-dark flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:brightness-110"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  แก้ไข
                </button>

                {!deck.isPreset && (
                  <button
                    onClick={() => onDeleteDeck(deck.id)}
                    title="ลบเด็ค"
                    className="ui-pixel-btn-dark flex items-center gap-1 text-xs font-semibold text-rose-300 cursor-pointer hover:brightness-110"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ลบ
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Archetype Picker Modal before entering Deck Builder */}
      {pickArchetypeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPickArchetypeOpen(false)}
        >
          <div
            className="w-full max-w-md ui-pixel-panel shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-display font-bold text-amber-300">เลือกประเภทเด็ค</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  เลือกสายก่อนเริ่มจัดเด็ค (ไม่สามารถใช้การ์ดข้ามสายได้)
                </p>
              </div>
              <button
                onClick={() => setPickArchetypeOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {(
                [
                  { id: 'deck2', title: 'Aggro', desc: 'เน้นเกมเร็ว คอมโบ และคีย์เวิร์ดต่อสู้' },
                  { id: 'deck3', title: 'Midrange', desc: 'เน้นจังหวะเกมสมดุล บัฟพลังยูนิต คีย์เวิร์ดสืบทอด และคุมจังหวะต่อสู้ (10 แบบ)' },
                  { id: 'deck1', title: 'Control', desc: 'เน้นคุมสนาม เวททำลาย และจัดการทรัพยากร' },
                ] as { id: DeckId; title: string; desc: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    playSound('menu-click');
                    setPickArchetypeOpen(false);
                    onCreateNew(item.id);
                  }}
                  className="w-full ui-pixel-btn text-left cursor-pointer transition flex flex-col gap-0.5"
                >
                  <span className="text-sm font-extrabold">{item.title}</span>
                  <span className="text-xs opacity-80">{item.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
