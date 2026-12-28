// The constellation in the Mo logo, in the pixels of public/mo-dark.png
// (837 × 768; mo.svg has the same proportions). Shared by the home page's
// travelling logo and by the stars left in the logo's empty places.
export const LOGO_WIDTH = 837;
export const LOGO_HEIGHT = 768;

// [x, y, radius], in the order the stars leave a place, from the far tip down
// to the star inside the o.
export const LOGO_STARS: [number, number, number][] = [
  [53, 164, 11], // 0
  [182, 42, 11], // 1
  [323, 210, 16], // 2
  [363, 336, 9], // 3
  [402, 353, 9], // 4
  [321, 403, 18], // 5
  [370, 414, 9], // 6
  [418, 423, 14], // 7
  [500, 491, 17], // 8
  [675, 613, 19], // 9
];
// Pairs of indexes into LOGO_STARS.
export const LOGO_LINES: [number, number][] = [
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 7],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [8, 9],
];

// Faint stars marking a place the logo can land. Hidden by default: only the
// home page (LogoJourney's CSS) shows them, in place of the logo itself.
export function LogoGhost({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`} aria-hidden="true" className={`mo-dock-ghost ${className}`} style={{ display: "none", ...style }}>
      {LOGO_LINES.map(([from, to]) => (
        <line
          key={`${from}-${to}`}
          x1={LOGO_STARS[from][0]}
          y1={LOGO_STARS[from][1]}
          x2={LOGO_STARS[to][0]}
          y2={LOGO_STARS[to][1]}
          stroke="currentColor"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          opacity={0.6}
        />
      ))}
      {LOGO_STARS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r * 1.3} fill="currentColor" />
      ))}
    </svg>
  );
}
