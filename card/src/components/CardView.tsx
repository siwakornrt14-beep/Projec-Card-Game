import React from 'react';
import { motion } from 'framer-motion';
import { CARDS } from '../data/cards';
import { CardDefinition } from '../types/game';

interface CardViewProps {
  defId: string;
  manaCost?: number;
  atk?: number;
  hp?: number;
  baseAtk?: number;
  baseHp?: number;
  ready?: boolean;
  frozen?: boolean;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
  onRightClick?: (def: CardDefinition) => void;
}

export const CardView: React.FC<CardViewProps> = ({
  defId,
  manaCost,
  atk,
  hp,
  baseAtk,
  baseHp,
  ready,
  frozen,
  selected,
  disabled,
  compact,
  onClick,
  onRightClick,
}) => {
  const def = CARDS[defId];
  if (!def) return null;

  const displayCost = manaCost ?? def.manaCost;
  const displayAtk = atk ?? def.atk ?? 0;
  const displayHp = hp ?? def.hp ?? 0;
  const origAtk = baseAtk ?? def.atk ?? 0;
  const origHp = baseHp ?? def.hp ?? 0;

  const atkColor =
    displayAtk > origAtk ? 'text-emerald-400' : displayAtk < origAtk ? 'text-rose-400' : 'text-white';
  const hpColor =
    displayHp > origHp ? 'text-emerald-400' : displayHp < origHp ? 'text-rose-400' : 'text-white';

  const frameHighlight = selected
    ? 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.65)]'
    : ready
      ? 'ring-2 ring-emerald-400/80 ready-glow'
      : '';

  return (
    <motion.div
      whileHover={disabled ? undefined : { y: -6, scale: 1.03 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      onClick={disabled ? undefined : onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onRightClick?.(def);
      }}
      className={`relative select-none rounded-lg bg-slate-950 overflow-hidden shadow-lg transition-shadow ${frameHighlight} ${
        compact ? 'w-28 h-40' : 'w-32 h-44 sm:w-36 sm:h-48'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      {/* Artwork fitted inside the frame's upper art window */}
      <div
        className="card-art-container absolute"
        style={{ left: '7.5%', top: '8%', width: '85%', height: '76%' }}
      >
        <img
          src={def.image}
          alt={def.name}
          className={`card-art-img ${def.isLandscape ? 'landscape' : 'portrait'}`}
          draggable={false}
        />
      </div>

      {/* Red Pixel/Geometric Card Frame Overlay */}
      <img
        src="/UI/UI_card/card_frame_red.png"
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
      />

        {/* Mana Cost Badge (top-left corner) */}
        <div className="absolute top-1 left-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-sky-600/95 border border-sky-300/75 flex items-center justify-center text-[11px] sm:text-xs font-bold text-white shadow-md">
          {displayCost}
        </div>

        {/* Frozen indicator */}
        {frozen && (
          <div className="absolute inset-0 bg-cyan-900/40 flex items-center justify-center pointer-events-none">
            <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400 text-[10px] font-bold text-cyan-200">
              ❄️ แช่แข็ง
            </span>
          </div>
        )}

        {/* Bottom Box Stats (ATK / HP for Unit cards) */}
        {def.type === 'unit' && (
          <div
            className="absolute flex items-center justify-between px-1.5 text-[11px] sm:text-xs font-bold pointer-events-none"
            style={{ left: '7%', right: '7%', bottom: '3.5%', height: '12%' }}
          >
            <span className={`leading-none drop-shadow ${atkColor}`}>⚔️ {displayAtk}</span>
            <span className={`leading-none drop-shadow ${hpColor}`}>❤️ {displayHp}</span>
          </div>
        )}
    </motion.div>
  );
};
