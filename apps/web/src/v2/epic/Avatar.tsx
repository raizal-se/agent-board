import type { v2 } from '@agent-board/model';

/** Brief section 9 side colours. */
export const SIDE_COLORS: Record<v2.PersonSide, string> = {
  product: '#2F54C8',
  engineering: '#B4480D',
  sales: '#7A3CD6',
};

export const SIDE_NAMES: Record<v2.PersonSide, string> = {
  product: 'Product',
  engineering: 'Engineering',
  sales: 'Sales',
};

/**
 * Side-coded person avatar with distinct shape per side (brief section 9):
 * product = circle (#2F54C8), engineering = rounded square (#B4480D), sales = diamond (#7A3CD6).
 */
export function Avatar({ name, side, size = 24 }: { name: string; side: v2.PersonSide; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const color = SIDE_COLORS[side];
  return (
    <span
      className={`v2-avatar v2-avatar-${side}`}
      data-side={side}
      title={`${name} (${SIDE_NAMES[side]})`}
      style={{ width: size, height: size, ['--side-color' as string]: color }}
      aria-label={`${name}, ${SIDE_NAMES[side]}`}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" className="v2-avatar-shape" aria-hidden="true">
        {side === 'product' && <circle cx="12" cy="12" r="11" fill={color} />}
        {side === 'engineering' && <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill={color} />}
        {side === 'sales' && <polygon points="12,1 23,12 12,23 1,12" fill={color} />}
      </svg>
      <span className="v2-avatar-letter">{initial}</span>
    </span>
  );
}
