import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CardDefinition, CardInstance } from '../types/game';
import { CardView } from './CardView';

interface DeckSelectModalProps {
  cards: CardInstance[];
  title: string;
  onConfirm: (selectedInstanceId: string) => void;
  onCancel: () => void;
  onInspectCard?: (def: CardDefinition) => void;
}

export const DeckSelectModal: React.FC<DeckSelectModalProps> = ({
  cards,
  title,
  onConfirm,
  onCancel,
  onInspectCard,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(cards[0]?.instanceId ?? null);
  const activeSelectedId = cards.some((c) => c.instanceId === selectedId)
    ? selectedId
    : (cards[0]?.instanceId ?? null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-2xl ui-pixel-panel shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-amber-300">{title}</h3>
          <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto py-3 px-2 bg-slate-950/70 rounded-xl border border-slate-800">
          {cards.map((card) => (
            <div key={card.instanceId} className="shrink-0">
              <CardView
                defId={card.defId}
                compact
                selected={activeSelectedId === card.instanceId}
                onClick={() => setSelectedId(card.instanceId)}
                onRightClick={onInspectCard}
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="ui-pixel-btn-dark py-0.5 text-sm font-semibold cursor-pointer hover:brightness-110"
          >
            ยกเลิก
          </button>
          <button
            disabled={!activeSelectedId}
            onClick={() => activeSelectedId && onConfirm(activeSelectedId)}
            className="ui-pixel-btn py-0.5 text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            ยืนยัน
          </button>
        </div>
      </div>
    </div>
  );
};
