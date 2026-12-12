import { useId, useState } from 'react';
import { RiderDef } from '../game/types';

interface MonsterArtworkProps {
  rider: RiderDef;
  className?: string;
  locked?: boolean;
}

/**
 * Renders the authentic coloring-book card illustration cropped cleanly
 * from the uploaded Out of Lines Press Free Pack & Pool Card sheets,
 * framed in full (never sliced or cut off) with a crisp SVG fallback.
 */
export function MonsterArtwork({ rider, className = '', locked = false }: MonsterArtworkProps) {
  const [errored, setErrored] = useState(false);
  const clipId = `monster-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { sheet, sheetW, sheetH, x, y, w, h } = rider.art;

  if (rider.bossExclusive) {
    return (
      <div className={`relative overflow-hidden bg-[#120408] ${className}`}>
        <svg
          viewBox="0 0 240 280"
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full block transition-transform duration-200 ${
            locked ? 'grayscale contrast-125 brightness-50' : ''
          }`}
          role="img"
          aria-label={`${rider.name} boss illustration`}
        >
          <defs>
            <radialGradient id="demonHalo" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#ff4500" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#a30b24" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#120408" stopOpacity="1" />
            </radialGradient>
          </defs>
          <rect width="240" height="280" fill="url(#demonHalo)" />
          {/* Graphic-novel speed rays */}
          <g stroke="#ff5412" strokeOpacity="0.32" strokeWidth="3">
            <line x1="120" y1="115" x2="10" y2="20" />
            <line x1="120" y1="115" x2="230" y2="20" />
            <line x1="120" y1="115" x2="0" y2="115" />
            <line x1="120" y1="115" x2="240" y2="115" />
            <line x1="120" y1="115" x2="20" y2="220" />
            <line x1="120" y1="115" x2="220" y2="220" />
          </g>
          {/* Broad spiked shoulders & hellfire collar */}
          <path
            d="M28 280 L50 198 L82 178 L120 190 L158 178 L190 198 L212 280 Z"
            fill="#14050a"
            stroke="#ff2a54"
            strokeWidth="4"
          />
          <path
            d="M44 212 L24 180 L64 190 M196 212 L216 180 L176 190"
            fill="#2b0812"
            stroke="#ff5412"
            strokeWidth="3.5"
          />
          {/* Sweeping twin obsidian horns */}
          <path
            d="M84 106 C50 96 34 62 44 22 C60 44 76 60 98 76 Z"
            fill="#0b0508"
            stroke="#ffd166"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M156 106 C190 96 206 62 196 22 C180 44 164 60 142 76 Z"
            fill="#0b0508"
            stroke="#ffd166"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Demon horned skull / face */}
          <path
            d="M78 86 L120 68 L162 86 L168 144 L144 188 L120 198 L96 188 L72 144 Z"
            fill="#2a0710"
            stroke="#ff2a54"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Glowing molten eyes */}
          <polygon points="88,122 114,132 94,138" fill="#ffd166" />
          <polygon points="152,122 126,132 146,138" fill="#ffd166" />
          {/* Jagged fanged grin */}
          <path
            d="M92 162 L104 172 L112 162 L120 174 L128 162 L136 172 L148 162 L142 180 L120 186 L98 180 Z"
            fill="#ffedd5"
            stroke="#0b0508"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Flame crest */}
          <path
            d="M120 26 C112 48 104 54 108 72 L132 72 C136 54 128 48 120 26 Z"
            fill="#ff5412"
            stroke="#ffd166"
            strokeWidth="2.5"
          />
        </svg>
        {locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0e18]/65 px-2 text-center">
            <span className="font-mono text-[11px] font-bold tracking-wider text-[#ff2a54]">
              CATCH IN BOSS CHASE
            </span>
          </div>
        )}
      </div>
    );
  }

  if (errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#141720] text-[#f4efe6] p-3 text-center ${className}`}
      >
        <span
          className="font-display text-2xl tracking-wide uppercase"
          style={{ color: rider.accentColor }}
        >
          {rider.name}
        </span>
        <span className="text-xs text-[#9aa3b2] mt-1">{rider.poolNumber}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0d1018] p-1 ${className}`}>
      <svg
        viewBox={`${x} ${y} ${w} ${h}`}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full block transition-transform duration-200 ${
          locked ? 'grayscale contrast-125 brightness-50' : 'contrast-110'
        }`}
        role="img"
        aria-label={`${rider.name} coloring book illustration`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={x} y={y} width={w} height={h} />
          </clipPath>
        </defs>
        <rect x={x} y={y} width={w} height={h} fill="#f4efe6" />
        <image
          href={sheet}
          width={sheetW}
          height={sheetH}
          clipPath={`url(#${clipId})`}
          onError={() => setErrored(true)}
        />
      </svg>
      {locked && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0e18]/65 px-2 text-center"
        >
          <span className="font-mono text-[11px] font-bold tracking-wider text-[#ff7a29]">
            CAPTIVE IN TRUCK
          </span>
        </div>
      )}
    </div>
  );
}
