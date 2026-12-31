import React from 'react';

/**
 * Curved 5-segment Mana Gauge (half of the ring in /UI/UI_ตัวเกม/มานา.svg, 36° per segment)
 * with the phase button (/UI/UI_ตัวเกม/กดได้.svg, /UI/UI_ตัวเกม/หลังกด.svg) sitting in the center.
 *
 * Segment states (left → right):
 *  - [0, mana)          : available  → bright glowing cyan
 *  - [mana, maxMana)    : used       → dark
 *  - [maxMana, 5)       : locked     → gray
 *
 * Preview (previewCost !== null):
 *  - the rightmost `previewCost` available segments blink (they would be spent)
 *  - if previewCost > mana, all available segments blink and the missing amount
 *    blinks red on the following used/locked segments
 */

export const MANA_SLOTS = 5;

const CX = 128;
const CY = 128;
const VIEW_W = 184;
const VIEW_H = 256;

// Proportions taken directly from มานา.svg
const RIM_OUTER = 114;
const RIM_INNER = 56;
const RIM_INSET_DEG = 5;
const TRACK_OUTER = 110;
const TRACK_INNER = 60;
const TRACK_INSET_DEG = 6;
const SEG_DEG = 36;

const BUTTON_RADIUS = 50;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: CX + r * Math.sin(rad), y: CY - r * Math.cos(rad) };
}

function segmentPath(startDeg: number, endDeg: number, rOuter: number, rInner: number) {
  const o1 = polar(rOuter, startDeg);
  const o2 = polar(rOuter, endDeg);
  const i2 = polar(rInner, endDeg);
  const i1 = polar(rInner, startDeg);
  const f = (n: number) => n.toFixed(2);
  return [
    `M${f(o1.x)},${f(o1.y)}`,
    `A${rOuter},${rOuter} 0 0 1 ${f(o2.x)},${f(o2.y)}`,
    `L${f(i2.x)},${f(i2.y)}`,
    `A${rInner},${rInner} 0 0 0 ${f(i1.x)},${f(i1.y)}`,
    'Z',
  ].join(' ');
}

const SEGMENTS = Array.from({ length: MANA_SLOTS }, (_, k) => {
  // Rotated 90° counter-clockwise: -180° (bottom) → -90° (left) → 0° (top)
  const start = -180 + SEG_DEG * k;
  const end = start + SEG_DEG;
  return {
    rim: segmentPath(start + RIM_INSET_DEG, end - RIM_INSET_DEG, RIM_OUTER, RIM_INNER),
    track: segmentPath(start + TRACK_INSET_DEG, end - TRACK_INSET_DEG, TRACK_OUTER, TRACK_INNER),
  };
});

type SegmentState = 'available' | 'used' | 'locked';

interface ManaGaugeProps {
  mana: number;
  maxMana: number;
  previewCost: number | null;
  phaseLabel: string;
  canPress: boolean;
  buttonTitle?: string;
  onPress: () => void;
  height?: number;
}

export const ManaGauge: React.FC<ManaGaugeProps> = ({
  mana,
  maxMana,
  previewCost,
  phaseLabel,
  canPress,
  buttonTitle,
  onPress,
  height = 220,
}) => {
  const max = Math.max(0, Math.min(MANA_SLOTS, maxMana));
  const cur = Math.max(0, Math.min(max, mana));
  const scale = height / VIEW_H;
  const width = VIEW_W * scale;

  const cost = previewCost !== null ? Math.max(0, previewCost) : 0;
  const blinkFrom = previewCost !== null ? Math.max(0, cur - cost) : cur;
  const shortage = previewCost !== null ? Math.max(0, cost - cur) : 0;

  const stateOf = (k: number): SegmentState => (k < cur ? 'available' : k < max ? 'used' : 'locked');

  const btnSize = BUTTON_RADIUS * 2 * scale;

  return (
    <div className="relative select-none" style={{ width, height }}>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        width={width}
        height={height}
        className="absolute inset-0 overflow-visible pointer-events-none"
        style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.75))' }}
      >
        <defs>
          {/* Darkened steel rim to fit the dark-fantasy candle-lit table */}
          <linearGradient id="manaRim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B4B9BF" />
            <stop offset="50%" stopColor="#6A7078" />
            <stop offset="100%" stopColor="#2A2D31" />
          </linearGradient>
          <linearGradient id="manaAvailable" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B9F6FF" />
            <stop offset="45%" stopColor="#38D5F8" />
            <stop offset="100%" stopColor="#0B7FD1" />
          </linearGradient>
          <linearGradient id="manaUsed" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#11233A" />
            <stop offset="100%" stopColor="#070D18" />
          </linearGradient>
          <linearGradient id="manaLocked" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4A4D55" />
            <stop offset="100%" stopColor="#2B2C32" />
          </linearGradient>
          <filter id="manaGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Metal rim segments */}
        {SEGMENTS.map((s, k) => (
          <path key={`rim-${k}`} d={s.rim} fill="url(#manaRim)" />
        ))}

        {/* Track segments (state colored) */}
        {SEGMENTS.map((s, k) => {
          const st = stateOf(k);
          const isBlinking = previewCost !== null && st === 'available' && k >= blinkFrom;
          const isShortage = shortage > 0 && k >= cur && k < cur + shortage;
          const fill =
            st === 'available' ? 'url(#manaAvailable)' : st === 'used' ? 'url(#manaUsed)' : 'url(#manaLocked)';
          return (
            <g key={`track-${k}`}>
              <path
                d={s.track}
                fill={fill}
                filter={st === 'available' ? 'url(#manaGlow)' : undefined}
                className={isBlinking ? 'mana-seg-blink' : undefined}
                style={{ transition: 'fill 220ms ease' }}
              />
              {st === 'used' && (
                <path d={s.track} fill="none" stroke="#1E3A5F" strokeOpacity={0.7} strokeWidth={1.2} />
              )}
              {isShortage && (
                <path d={s.track} fill="#F43F5E" filter="url(#manaGlow)" className="mana-seg-blink-red" />
              )}
            </g>
          );
        })}
      </svg>

      {/* Phase button in the gauge center */}
      <button
        type="button"
        disabled={!canPress}
        onClick={onPress}
        title={buttonTitle}
        className={`absolute rounded-full flex items-center justify-center transition-transform ${
          canPress ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-not-allowed'
        }`}
        style={{
          width: btnSize,
          height: btnSize,
          left: CX * scale - btnSize / 2,
          top: CY * scale - btnSize / 2,
          backgroundImage: `url('/UI/UI_ตัวเกม/${canPress ? 'กดได้' : 'หลังกด'}.svg')`,
          backgroundSize: '100% 100%',
          filter: canPress ? 'drop-shadow(0 0 10px rgba(79,227,255,0.55))' : undefined,
        }}
      >
        <span
          className={`font-display font-bold tracking-wider leading-none ${
            canPress ? 'text-cyan-50' : 'text-slate-400'
          }`}
          style={{ fontSize: Math.max(10, 15 * scale * 1.2), textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
        >
          {phaseLabel}
        </span>
      </button>
    </div>
  );
};
