import { memo, useId } from 'react';

/** Original PulseX monogram. Two ascending traces and a crossing cut form a pulse. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      fill="none"
    >
      <path fill="#9BA8FF" d="M2 23 10 9h8L9 25H2zm12 4 9-16h10l-9 16z" />
      <path fill="#D1D8FF" d="m18 9 5 2-9 16-5-2z" />
      <path fill="#596BDD" d="m24 27 9-16 1 4-6 12z" />
    </svg>
  );
}
const themes = [
  ['#bde6a8', '#dceed0', '#416548'],
  ['#e9ad93', '#ffdebf', '#875145'],
  ['#b7b2e8', '#e3defa', '#5b548d'],
  ['#e2cb87', '#fff0ad', '#827049'],
  ['#9dccca', '#cdece1', '#477a79'],
  ['#e8adc7', '#ffe1e8', '#945f79'],
  ['#a7c3e6', '#deebf1', '#567597'],
  ['#b3caa4', '#e8efd5', '#53654d'],
  ['#c5b7a5', '#f5e5ce', '#786858'],
  ['#afb3d6', '#e4e6f4', '#50577d'],
  ['#e6b390', '#ffddaa', '#8f6650'],
  ['#c2afdc', '#ebd5f3', '#72618e'],
] as const;
function stamp(n: number, body: string, shade: string) {
  const dark = '#25262e',
    stroke = {
      stroke: dark,
      strokeWidth: 1.55,
      strokeLinejoin: 'round' as const,
      strokeLinecap: 'round' as const,
    };
  switch (n % 12) {
    case 0:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M9 29q-2-8 5-11-1-8 5-8 5-1 6 6 4-2 7 0 2-6 7-5 5 1 4 8 6 4 4 10-1 10-17 11-16 0-21-11Z"
          />
          <circle fill={dark} cx="19" cy="17" r="1.6" />
          <circle fill={dark} cx="38" cy="18" r="1.6" />
          <path fill="none" d="M16 28q11 13 24-1" />
          <path stroke={shade} d="m13 26 3-1m24 0 3 2" />
        </g>
      );
    case 1:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M9 33q8-2 11-8 2-11 13-13 9-1 10 6l6 3-7 3q-1 9-12 13-11 4-21-4Z"
          />
          <path fill={shade} d="m14 32 18-11q2 12-18 11Z" />
          <circle cx="37" cy="18" r="1.2" />
          <path d="m29 37-3 5m8-6-2 5m-8 1 6 1m0-2 6 1" />
        </g>
      );
    case 2:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M12 38q3-5 2-15 1-13 13-14 15 0 16 15 0 9 3 14-4 3-8-1-4 8-9 1-5 8-9-1-5 5-8 1Z"
          />
          <path fill={dark} d="M22 22q3-4 4 0v5h-4Zm10 0q3-4 4 0v5h-4Z" />
          <path fill="none" d="M27 29q2 2 4 0" />
        </g>
      );
    case 3:
      return (
        <g {...stroke} transform="rotate(-8 28 26)">
          <rect x="7" y="13" width="42" height="28" rx="3" fill={body} />
          <path fill={shade} d="M11 17h34v15H11z" />
          <rect x="15" y="21" width="26" height="8" rx="4" fill={body} />
          <circle cx="20" cy="25" r="2" />
          <circle cx="36" cy="25" r="2" />
          <path d="m14 40 4-6h20l4 6" fill={body} />
          <path d="M23 18h10" />
        </g>
      );
    case 4:
      return (
        <g {...stroke}>
          <path d="m21 14-5-5m13 5 7-7" fill="none" />
          <rect x="9" y="14" width="38" height="26" rx="4" fill={body} />
          <rect x="13" y="18" width="24" height="17" rx="3" fill={shade} />
          <path stroke={body} d="m16 27 4 0 3-4 4 8 3-6h4" />
          <circle fill={dark} cx="42" cy="22" r="1.5" />
          <path d="M40 28h3m-3 3h3m-28 9-2 3m26-3 2 3" />
        </g>
      );
    case 5:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M11 35q-7-8 2-14 1-12 14-10 8 0 11 8 11-2 11 8 1 10-12 10l-17 1q-6 0-9-3Z"
          />
          <path fill="none" d="M21 25q1-3 3 0m7 0q1-3 3 0m-9 4q2 3 5-1" />
          <path stroke={shade} d="m15 41 2-3m18 4 2-3" />
        </g>
      );
    case 6:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M27 24Q14 5 6 14q-1 9 12 14-9-2-7 4 4 8 15 0h4q11 8 15 0 1-6-7-4 13-6 12-14-10-9-21 10Z"
          />
          <path fill={shade} d="m12 17 10 5-7 2Zm32 0-10 5 7 2Z" />
          <path d="m26 20-4-7m8 7 4-7" />
          <path fill={dark} d="m28 18 2 9-2 10-2-10Z" />
        </g>
      );
    case 7:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="M39 11q-15-6-23 5-10 13 2 23 12 9 24-3-15 2-17-10-1-10 14-15Z"
          />
          <path fill="none" d="M17 25q2 2 4-1" />
          <path fill={shade} d="m37 16 2 5 5 1-4 3 1 5-5-3-4 2 1-5-3-3 5-1Z" />
        </g>
      );
    case 8:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="m12 15 10 4q5-2 12 0l11-6-1 14q6 14-15 15-17 0-18-10l1-17Z"
          />
          <path fill={shade} d="m16 19 5 3-5 2Zm24 0-4 4 5 1Z" />
          <path
            fill="none"
            d="m18 28 5-1m10 0 5 1m-13 7q3 2 4-2 1 4 4 1m-19-3-7-2m9 6-7 1m32-5 7-1m-8 5 8 1"
          />
          <path fill={dark} d="m26 30 5-1-3 4Z" />
        </g>
      );
    case 9:
      return (
        <g {...stroke} transform="rotate(12 28 26)">
          <path
            fill={body}
            d="M22 11h12v5h-2v8l11 12q2 5-3 6H16q-5-1-3-6l11-12v-8h-2z"
          />
          <path fill={shade} d="M17 35q5-4 10-2 7 2 12-1l4 6-1 3H15l-1-3Z" />
          <path d="M22 15h12m-12 14 3-4" />
          <circle cx="25" cy="36" r="1" fill={body} />
          <circle cx="32" cy="38" r="1" fill={body} />
        </g>
      );
    case 10:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="m13 13 10 5q6-3 11 0l9-5-2 12q4 13-11 17-17-2-17-15Z"
          />
          <circle cx="22" cy="26" r="6" fill={shade} />
          <circle cx="35" cy="26" r="6" fill={shade} />
          <circle cx="22" cy="25" r="2" fill={body} />
          <circle cx="35" cy="25" r="2" fill={body} />
          <path fill={dark} d="m26 31 5 0-2 5Z" />
          <path d="m21 40-2 3m14-3 2 3" />
        </g>
      );
    default:
      return (
        <g {...stroke}>
          <path
            fill={body}
            d="m9 29 1-7 5-3 3-6 6 1 5-5 5 5 6-1 3 6 5 3v7L33 39H23Z"
          />
          <path fill={shade} d="M9 29q19 9 39 0L33 41H23Z" />
          <path
            d="m15 20 9 13m-4-17 6 16m3-19v19m10-15-7 15m11-10-8 11"
            fill="none"
          />
        </g>
      );
  }
}
export const CoinAvatar = memo(function CoinAvatar({
  id,
  size = 44,
  seed,
}: {
  id: string;
  size?: number;
  seed?: number;
}) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  if (seed !== undefined) h = (h ^ (seed >>> 0)) >>> 0;
  const [bg, body, shade] = themes[(h >>> 7) % themes.length]!;
  return (
    <svg
      width={size}
      height={size}
      className="coin-avatar"
      viewBox="0 0 56 52"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="56" height="52" fill={bg} />
      <path
        fill="none"
        stroke={shade}
        opacity=".22"
        strokeWidth=".7"
        d={
          h % 2 === 0
            ? 'm-5 41 22-48m-15 59L31-9M9 60 39-2m-13 60L53 0m-9 59 20-43'
            : 'M0 10h56M0 22h56M0 34h56M0 46h56M6 0v52M18 0v52M30 0v52M42 0v52M54 0v52'
        }
      />
      <g transform={'rotate(' + (((h >>> 23) % 15) - 7) + ' 28 26)'}>
        {stamp(h % 12, body, shade)}
      </g>
      <path
        fill={shade}
        opacity=".53"
        d={Array.from({ length: 24 }, (_, i) =>
          (h >>> i % 32) & 1 ? 'M' + (3 + i * 2) + ' 48h1v1.5h-1Z' : '',
        ).join('')}
      />
    </svg>
  );
});
export const Sparkline = memo(function Sparkline({
  values,
  positive,
  width = 86,
  height = 27,
  fill = false,
}: {
  values: readonly number[];
  positive?: boolean;
  width?: number;
  height?: number;
  fill?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const finite = values.filter(Number.isFinite);
  const vals = finite.length > 1 ? finite : [0, 0];
  const lo = Math.min(...vals),
    hi = Math.max(...vals);
  const pts = vals.map((v, i) => [
    1 + (i * (width - 2)) / (vals.length - 1),
    hi === lo ? height / 2 : 2 + ((hi - v) * (height - 4)) / (hi - lo),
  ]);
  const d = pts
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x!.toFixed(2)},${y!.toFixed(2)}`)
    .join(' ');
  const c =
    (positive ?? vals[vals.length - 1]! >= vals[0]!) ? '#24D69A' : '#FF697A';
  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        {fill && (
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={c} stopOpacity=".20" />
            <stop offset="1" stopColor={c} stopOpacity=".015" />
          </linearGradient>
        )}
      </defs>
      {fill && <path d={`${d}L${width},${height}H0Z`} fill={`url(#${id})`} />}
      <path
        d={d}
        stroke={c}
        strokeWidth="1.55"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});
