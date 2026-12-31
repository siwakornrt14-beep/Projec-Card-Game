import React, { useState } from 'react';
import { CARDS } from '../data/cards';
import { CardDefinition, CardInstance } from '../types/game';
import { CardView } from './CardView';
import { playSound } from '../utils/sound';

interface HandCardProps {
  card: CardInstance;
  manaCost: number;
  isBeingDragged: boolean;
  isHandTarget: boolean;
  isSnappedTarget?: boolean;
  isDimmed: boolean;
  fanAngleDeg?: number;
  fanOffsetY?: number;
  overlapPx?: number;
  cardRef?: (el: HTMLDivElement | null) => void;
  onHoverChange?: (hovering: boolean) => void;
  onPointerStart: (card: CardInstance, e: React.PointerEvent<HTMLDivElement>) => void;
  onSelectTarget: (card: CardInstance, e: React.MouseEvent) => void;
  onRightClick: (def: CardDefinition) => void;
}

export const HandCard: React.FC<HandCardProps> = ({
  card,
  manaCost,
  isBeingDragged,
  isHandTarget,
  isSnappedTarget = false,
  isDimmed,
  fanAngleDeg = 0,
  fanOffsetY = 0,
  overlapPx = 0,
  cardRef,
  onHoverChange,
  onPointerStart,
  onSelectTarget,
  onRightClick,
}) => {
  const [hovered, setHovered] = useState(false);

  const outerTransform = isBeingDragged
    ? 'none'
    : isHandTarget
      ? `translateY(${isSnappedTarget ? -18 : -10}px) rotate(${fanAngleDeg * 0.35}deg) scale(${isSnappedTarget ? 1.14 : 1.02})`
      : hovered && !isDimmed
        ? 'translateY(-18px) rotate(0deg) scale(1.24)'
        : `translateY(${fanOffsetY}px) rotate(${fanAngleDeg}deg) scale(1)`;

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => {
        setHovered(true);
        onHoverChange?.(true);
        if (!isBeingDragged && !isDimmed) {
          playSound('card-hover');
        }
      }}
      onMouseLeave={() => {
        setHovered(false);
        onHoverChange?.(false);
      }}
      style={{
        marginLeft: overlapPx ? `${overlapPx}px` : undefined,
        transform: outerTransform,
        transformOrigin: 'bottom center',
        zIndex: isHandTarget ? (isSnappedTarget ? 45 : 30) : hovered && !isDimmed ? 40 : undefined,
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || isHandTarget || isDimmed) return;
        onPointerStart(card, e);
      }}
      onClick={(e) => {
        if (isHandTarget) {
          onSelectTarget(card, e);
        } else {
          e.stopPropagation();
        }
      }}
      className={`relative touch-none transition-all duration-200 ${
        isBeingDragged
          ? 'transition-none opacity-0 pointer-events-none'
          : isHandTarget
            ? `ring-2 rounded-xl shadow-[0_0_20px_rgba(251,191,36,0.85)] ${
                isSnappedTarget ? 'ring-amber-300 ring-4' : 'ring-amber-400'
              }`
            : isDimmed
              ? 'opacity-35 translate-y-1/2'
              : 'translate-y-1/2 group-hover:-translate-y-3'
      }`}
    >
      <CardView
        defId={card.defId}
        manaCost={manaCost}
        atk={CARDS[card.defId]?.type === 'unit' ? (CARDS[card.defId].atk ?? 0) + (card.atkBuff ?? 0) : undefined}
        hp={CARDS[card.defId]?.type === 'unit' ? (CARDS[card.defId].hp ?? 0) + (card.hpBuff ?? 0) : undefined}
        compact
        onRightClick={onRightClick}
      />
    </div>
  );
};
