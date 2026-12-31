import React from 'react';
import { X } from 'lucide-react';
import { CardDefinition } from '../types/game';

interface CardInspectModalProps {
  card: CardDefinition | null;
  onClose: () => void;
}

export const CardInspectModal: React.FC<CardInspectModalProps> = ({ card, onClose }) => {
  if (!card) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl ui-pixel-panel shadow-2xl flex flex-col sm:flex-row items-center sm:items-start gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-slate-200 hover:bg-black cursor-pointer"
          aria-label="Close inspect modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Framed Full Card Preview */}
        <div className="relative shrink-0 w-44 h-64 rounded-lg bg-slate-950 overflow-hidden shadow-xl">
          <div
            className="card-art-container absolute"
            style={{ left: '7.5%', top: '8%', width: '85%', height: '76%' }}
          >
            <img
              src={card.image}
              alt={card.name}
              className={`card-art-img ${card.isLandscape ? 'landscape' : 'portrait'}`}
              draggable={false}
            />
          </div>

          <img
            src="/UI/UI_card/card_frame_red.png"
            alt=""
            draggable={false}
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          />
          <div className="absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-sky-600/95 border border-sky-300/75 flex items-center justify-center text-sm font-bold text-white shadow-md">
            {card.manaCost}
          </div>
          {card.type === 'unit' && (
            <div
              className="absolute flex items-center justify-between px-2.5 text-sm font-bold pointer-events-none"
              style={{ left: '7%', right: '7%', bottom: '3.5%', height: '12%' }}
            >
              <span className="leading-none text-white drop-shadow">⚔️ {card.atk}</span>
              <span className="leading-none text-white drop-shadow">❤️ {card.hp}</span>
            </div>
          )}
        </div>

        {/* Card Details */}
        <div className="flex-1 space-y-3 w-full pr-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xl font-bold text-amber-200">{card.name}</h3>
            <span className="px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold shrink-0">
              {card.type === 'unit' ? 'ยูนิต' : card.type === 'spell' ? 'เวท' : 'พื้นที่'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
            <span className="px-2.5 py-0.5 rounded-full bg-sky-600/30 border border-sky-400/40 text-sky-300 text-xs">
              {card.manaCost} Mana
            </span>
            {card.type === 'unit' && (
              <>
                <span className="text-rose-400">⚔️ ATK: {card.atk}</span>
                <span className="text-emerald-400">❤️ HP: {card.hp}</span>
              </>
            )}
          </div>
          {card.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {card.keywords.map((kw) => (
                <span
                  key={kw}
                  className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
          <p className="text-sm text-slate-300 leading-relaxed">{card.description}</p>
        </div>
      </div>
    </div>
  );
};
