import type { v2 } from '@agent-board/model';

/** Brief section 9 side colours. */
export const SIDE_COLORS: Record<v2.PersonSide, string> = {
  product: '#2F54C8',
  engineering: '#B4480D',
  qa: '#0F7B6C',
  sales: '#7A3CD6',
};

export const SIDE_NAMES: Record<v2.PersonSide, string> = {
  product: 'Product',
  engineering: 'Engineering',
  qa: 'QA',
  sales: 'Sales',
};

/** The side's shape inside a 24 x 24 box: circle, rounded square or diamond. */
function SideShape({
  side,
  fill,
  stroke,
  strokeWidth = 0,
  dashed = false,
}: {
  side: v2.PersonSide;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  dashed?: boolean;
}) {
  const inset = strokeWidth / 2;
  const common = {
    fill,
    stroke,
    strokeWidth: strokeWidth || undefined,
    strokeDasharray: dashed ? '3 2.4' : undefined,
  };
  if (side === 'product') return <circle cx="12" cy="12" r={12 - inset} {...common} />;
  if (side === 'engineering') {
    return <rect x={inset} y={inset} width={24 - 2 * inset} height={24 - 2 * inset} rx="6" {...common} />;
  }
  return <polygon points={`12,${inset} ${24 - inset},12 12,${24 - inset} ${inset},12`} {...common} />;
}

/**
 * Side-coded person avatar with distinct shape per side (brief section 9):
 * product = circle (#2F54C8), engineering = rounded square (#B4480D), sales = diamond (#7A3CD6).
 * `ring` draws a white outline (stacked avatars in the top bar); `waiting` draws an empty dashed
 * outline, used for an approval slot that is not filled yet.
 */
export function Avatar({
  name,
  side,
  size = 20,
  ring = false,
  waiting = false,
  title,
}: {
  name: string;
  side: v2.PersonSide;
  size?: number;
  ring?: boolean;
  waiting?: boolean;
  title?: string;
}) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const color = SIDE_COLORS[side];
  // The diamond needs a little more room to look the same size as the others.
  const box = side === 'sales' ? Math.round(size * 1.1) : size;
  const label = title ?? `${name}, ${SIDE_NAMES[side]}`;
  return (
    <span
      className={`v2-avatar v2-avatar-${side}${waiting ? ' is-waiting' : ''}`}
      data-side={side}
      title={title ?? `${name} (${SIDE_NAMES[side]})`}
      style={{ width: box, height: box, ['--side-color' as string]: color }}
      aria-label={label}
      role="img"
    >
      <svg width={box} height={box} viewBox="0 0 24 24" className="v2-avatar-shape" aria-hidden="true">
        {waiting ? (
          <SideShape side={side} fill="#ffffff" stroke={color} strokeWidth={1.8} dashed />
        ) : ring ? (
          <>
            <SideShape side={side} fill="#ffffff" />
            <g transform="translate(2.4 2.4) scale(0.8)">
              <SideShape side={side} fill={color} />
            </g>
          </>
        ) : (
          <SideShape side={side} fill={color} />
        )}
      </svg>
      <span
        className="v2-avatar-letter"
        aria-hidden="true"
        style={{ fontSize: Math.max(8, Math.round(size * 0.46 * 2) / 2), color: waiting ? color : undefined }}
      >
        {initial}
      </span>
    </span>
  );
}
