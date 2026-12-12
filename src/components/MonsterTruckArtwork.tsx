interface MonsterTruckArtworkProps {
  locked?: boolean;
  className?: string;
}

/**
 * Graphic-novel SVG illustration of Bigfoot's secret 100% completion monster truck
 * ("SNITCHES GET STITCHES"), with a stark dark silhouette state before unlock.
 */
export function MonsterTruckArtwork({
  locked = false,
  className = '',
}: MonsterTruckArtworkProps) {
  if (locked) {
    return (
      <div className={`relative overflow-hidden bg-[#0c0f18] ${className}`}>
        <svg
          viewBox="0 0 320 180"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          role="img"
          aria-label="Locked monster truck silhouette"
        >
          <defs>
            <radialGradient id="truckLockBg" cx="50%" cy="55%" r="65%">
              <stop offset="0%" stopColor="#1e2638" />
              <stop offset="100%" stopColor="#090c13" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="url(#truckLockBg)" />
          {/* Subtle horizon rim lines */}
          <line x1="0" y1="152" x2="320" y2="152" stroke="#232c40" strokeWidth="2" />
          {/* Locked towering monster truck silhouette */}
          <g fill="#05070c" stroke="#2c364d" strokeWidth="2.5" strokeLinejoin="round">
            {/* Roof floodlights & rollbar */}
            <rect x="130" y="28" width="46" height="8" rx="2" />
            <path d="M124 34 L124 62 M176 34 L196 66" strokeWidth="4" />
            {/* Twin vertical exhaust stacks */}
            <rect x="176" y="22" width="8" height="44" />
            {/* Supercharger hood blower */}
            <path d="M74 52 L106 50 L108 66 L74 66 Z" />
            {/* Cab & pickup body */}
            <path d="M46 72 L114 66 L132 38 L178 38 L184 68 L266 70 L274 96 L264 106 L52 106 L40 94 Z" />
            {/* Spiked front bullbar */}
            <path d="M40 80 L28 84 L38 96 L48 96 Z" />
            {/* Lifted chassis & suspension links */}
            <rect x="78" y="106" width="164" height="14" />
            <line x1="94" y1="112" x2="128" y2="132" strokeWidth="5" />
            <line x1="226" y1="112" x2="192" y2="132" strokeWidth="5" />
            {/* Giant 66-inch mud tires */}
            <circle cx="92" cy="128" r="36" />
            <circle cx="228" cy="128" r="36" />
          </g>
          {/* Faint inner wheel hubs */}
          <circle cx="92" cy="128" r="14" fill="#101521" stroke="#263047" strokeWidth="2" />
          <circle cx="228" cy="128" r="14" fill="#101521" stroke="#263047" strokeWidth="2" />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070a12]/45 px-2 text-center">
          <span className="font-mono text-[10px] font-bold tracking-[0.18em] uppercase text-[#ffd166] drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
            100% COMPLETION REWARD
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0c1220] ${className}`}>
      <svg
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        role="img"
        aria-label="SNITCHES GET STITCHES Bigfoot monster truck illustration"
      >
        <defs>
          <radialGradient id="truckMoonGlow" cx="50%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#ff7a29" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#1b2a4a" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#090d16" stopOpacity="1" />
          </radialGradient>
          <linearGradient id="truckBodyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c5994" />
            <stop offset="55%" stopColor="#1b3a63" />
            <stop offset="100%" stopColor="#10213a" />
          </linearGradient>
        </defs>

        <rect width="320" height="180" fill="url(#truckMoonGlow)" />
        {/* Harvest moon behind the lifted cab */}
        <circle cx="160" cy="64" r="48" fill="#ff7a29" fillOpacity="0.24" />
        {/* Asphalt ground plane */}
        <rect x="0" y="152" width="320" height="28" fill="#0b0e16" />
        <line x1="0" y1="152" x2="320" y2="152" stroke="#ff7a29" strokeOpacity="0.55" strokeWidth="2" />

        {/* Roaring flame plumes out of twin vertical exhaust stacks */}
        <path
          d="M180 24 C176 8 184 2 187 12 C192 2 197 12 190 24 Z"
          fill="#ff5412"
          stroke="#ffd166"
          strokeWidth="1.5"
        />

        {/* Chrome twin vertical exhaust stacks */}
        <rect x="178" y="22" width="9" height="48" fill="#dce6f2" stroke="#090c14" strokeWidth="2.5" />

        {/* Rollbar & roof lightbar */}
        <path
          d="M126 36 L126 64 M174 36 L202 68"
          stroke="#1d2433"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="130" y="26" width="44" height="9" rx="2" fill="#181e2c" stroke="#090c14" strokeWidth="2" />
        <circle cx="138" cy="30.5" r="3" fill="#fff2b8" />
        <circle cx="148" cy="30.5" r="3" fill="#fff2b8" />
        <circle cx="158" cy="30.5" r="3" fill="#fff2b8" />
        <circle cx="168" cy="30.5" r="3" fill="#fff2b8" />

        {/* Giant chrome supercharger hood blower */}
        <path
          d="M72 50 L108 48 L110 68 L72 68 Z"
          fill="#e2ebf5"
          stroke="#090c14"
          strokeWidth="2.5"
        />
        <rect x="68" y="52" width="8" height="12" fill="#ff5412" stroke="#090c14" strokeWidth="2" />

        {/* Lifted metallic blue pickup body */}
        <path
          d="M44 72 L114 66 L132 38 L178 38 L184 68 L268 70 L276 96 L264 106 L52 106 L38 94 Z"
          fill="url(#truckBodyGrad)"
          stroke="#090c14"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Cab glass + Bigfoot driver silhouette */}
        <polygon points="136,44 172,44 176,65 122,65" fill="#0d1524" stroke="#090c14" strokeWidth="2" />
        <circle cx="150" cy="54" r="6" fill="#5c3d2e" />
        <rect x="142" y="59" width="16" height="6" fill="#5c3d2e" />

        {/* Fiery orange racing slash & chrome fender flares */}
        <polygon points="50,84 268,78 266,87 48,93" fill="#ff5412" />
        <polygon points="50,80 268,74 268,78 50,84" fill="#ffd166" />

        {/* Front spiked bullbar & blazing headlight */}
        <path d="M40 76 L26 84 L38 98 L50 98 Z" fill="#181f2e" stroke="#dce6f2" strokeWidth="2" />
        <circle cx="44" cy="83" r="4.5" fill="#fff3c4" />

        {/* Lifted suspension & orange coilover shocks */}
        <rect x="82" y="106" width="156" height="11" fill="#131824" stroke="#090c14" strokeWidth="2" />
        <line x1="92" y1="106" x2="108" y2="128" stroke="#ff5412" strokeWidth="5" />
        <line x1="228" y1="106" x2="212" y2="128" stroke="#ff5412" strokeWidth="5" />
        <line x1="114" y1="112" x2="144" y2="132" stroke="#dce6f2" strokeWidth="3.5" />
        <line x1="206" y1="112" x2="176" y2="132" stroke="#dce6f2" strokeWidth="3.5" />

        {/* Twin 66-inch mud tires with deep chrome beadlock rims */}
        {[92, 228].map((cx) => (
          <g key={cx}>
            <circle
              cx={cx}
              cy="128"
              r="35"
              fill="#151820"
              stroke="#07090e"
              strokeWidth="4"
              strokeDasharray="10 4"
            />
            <circle cx={cx} cy="128" r="28" fill="#1a1e28" stroke="#2c3345" strokeWidth="2" />
            <circle cx={cx} cy="128" r="16" fill="#dce6f2" stroke="#090c14" strokeWidth="2.5" />
            <circle cx={cx} cy="128" r="7" fill="#ff5412" stroke="#090c14" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </div>
  );
}
