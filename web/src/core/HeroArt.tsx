/**
 * Hand-built vector illustration of Fergie: limestone downtown, clock tower, stone bridge
 * and the Bannock River at dusk. Original artwork made in code, so it needs no photo licence.
 */
function Windows({ x, y, cols, rows, w = 10, h = 14, gap = 12 }: { x: number; y: number; cols: number; rows: number; w?: number; h?: number; gap?: number }) {
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 3 + x) % 5 === 0;
      cells.push(<rect key={`${r}-${c}`} x={x + c * (w + gap)} y={y + r * (h + gap)} width={w} height={h} rx="2" fill={lit ? '#FFD479' : '#27424d'} opacity={lit ? 0.95 : 0.8} />);
    }
  return <>{cells}</>;
}

export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 1440 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d6a9c" />
          <stop offset="1" stopColor="#12304d" />
        </linearGradient>
        <linearGradient id="stone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#efe8d6" />
          <stop offset="1" stopColor="#cfc6ae" />
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="1090" cy="250" r="190" fill="url(#sun)" />
      <circle cx="1090" cy="250" r="46" fill="#fff0c9" />
      {[[980, 80], [1250, 46], [1360, 110], [820, 28]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.8" fill="#fff" opacity="0.8" />
      ))}

      {/* far hills */}
      <path d="M0 250 C150 200 300 230 450 210 C620 185 760 240 920 215 C1080 190 1240 235 1440 205 L1440 380 L0 380Z" fill="#4a4a8a" opacity="0.65" />
      <path d="M0 285 C180 250 330 275 520 255 C720 235 880 285 1080 260 C1230 242 1350 268 1440 255 L1440 380 L0 380Z" fill="#2c3466" />

      {/* downtown, left */}
      <g>
        <rect x="70" y="205" width="150" height="110" fill="url(#stone)" />
        <polygon points="62,205 145,168 228,205" fill="#7b4b4f" />
        <Windows x={86} y={222} cols={4} rows={2} />
        <rect x="236" y="190" width="120" height="125" fill="url(#stone)" />
        <polygon points="228,190 296,158 364,190" fill="#6a3f47" />
        <Windows x={252} y={206} cols={3} rows={2} gap={16} />
        <rect x="372" y="215" width="140" height="100" fill="url(#stone)" />
        <rect x="364" y="209" width="156" height="10" fill="#8a7d63" />
        <Windows x={388} y={236} cols={4} rows={1} />
        <rect x="396" y="278" width="26" height="37" rx="3" fill="#5b3a2e" />
      </g>

      {/* clock tower */}
      <g>
        <rect x="560" y="120" width="70" height="195" fill="url(#stone)" />
        <polygon points="552,120 595,54 638,120" fill="#6a3f47" />
        <rect x="592" y="36" width="6" height="22" fill="#6a3f47" />
        <circle cx="595" cy="152" r="21" fill="#fbf7ea" stroke="#8a7d63" strokeWidth="4" />
        <path d="M595 152 L595 138 M595 152 L606 158" stroke="#2b2f45" strokeWidth="3" strokeLinecap="round" />
        <rect x="584" y="196" width="22" height="30" rx="11" fill="#27424d" />
      </g>

      {/* downtown, right of tower */}
      <g>
        <rect x="650" y="200" width="130" height="115" fill="url(#stone)" />
        <polygon points="642,200 715,170 788,200" fill="#7b4b4f" />
        <Windows x={666} y={216} cols={4} rows={2} gap={9} />
        <rect x="796" y="222" width="120" height="93" fill="url(#stone)" />
        <Windows x={812} y={240} cols={3} rows={1} gap={16} />
        <rect x="934" y="196" width="100" height="119" fill="url(#stone)" />
        <polygon points="926,196 984,166 1042,196" fill="#6a3f47" />
        <Windows x={950} y={214} cols={3} rows={2} gap={9} />
      </g>

      {/* river */}
      <rect y="300" width="1440" height="80" fill="url(#river)" />
      <g stroke="#9bc3e8" strokeWidth="2" strokeLinecap="round" opacity="0.5" fill="none">
        <path d="M60 330 q20 -6 40 0 t40 0" />
        <path d="M300 350 q20 -6 40 0 t40 0" />
        <path d="M560 336 q20 -6 40 0 t40 0" />
        <path d="M860 354 q20 -6 40 0 t40 0" />
        <path d="M1120 332 q20 -6 40 0 t40 0" />
        <path d="M1320 352 q20 -6 40 0 t40 0" />
      </g>

      {/* stone bridge */}
      <g>
        <rect x="1000" y="278" width="440" height="22" fill="#b5ad98" />
        <rect x="1000" y="270" width="440" height="8" fill="#cfc6ae" />
        <path d="M1030 300 a45 45 0 0 1 90 0Z M1150 300 a45 45 0 0 1 90 0Z M1270 300 a45 45 0 0 1 90 0Z" fill="#12304d" />
      </g>

      {/* trees and foreground */}
      {[[40, 300], [1400, 296], [520, 312], [990, 308]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 3} y={y - 20} width="6" height="24" fill="#3b2a2a" />
          <circle cx={x} cy={y - 36} r="22" fill="#1f4d3d" />
          <circle cx={x + 14} cy={y - 26} r="16" fill="#27614b" />
        </g>
      ))}
    </svg>
  );
}
