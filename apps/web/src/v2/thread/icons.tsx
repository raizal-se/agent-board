import type { v2 } from '@agent-board/model';

/**
 * SVG icons only (`currentColor`), no Unicode symbols or emoji (brief §9).
 */

interface IconProps {
  size?: number;
  className?: string;
}

export function CheckIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M3.25 8.5L6.5 11.75L12.75 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function QuestionIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5.75 6.25a2.25 2.25 0 1 1 3.7 1.72c-.63.52-1.45.95-1.45 1.9v.38"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="12.6" r="1" fill="currentColor" />
    </svg>
  );
}

export function DotsIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <circle cx="4" cy="8" r="1.35" fill="currentColor" />
      <circle cx="8" cy="8" r="1.35" fill="currentColor" />
      <circle cx="12" cy="8" r="1.35" fill="currentColor" />
    </svg>
  );
}

export function MinusIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M3.5 8h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BotIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M8 2v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="2.5" y="4.5" width="11" height="8.5" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="6" cy="8.5" r="1" fill="currentColor" />
      <circle cx="10" cy="8.5" r="1" fill="currentColor" />
      <path d="M6 11h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function DiffIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M5 3.5v5M2.5 6h5M2.5 11.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 4.5h3.5M10 8h3.5M10 11.5h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function UndoIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M4.5 6.5H10a3 3 0 1 1 0 6H7.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 4L3.5 6.5L6.5 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CommentIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3 4.2A1.7 1.7 0 0 1 4.7 2.5h6.6A1.7 1.7 0 0 1 13 4.2v5.1a1.7 1.7 0 0 1-1.7 1.7H6.8L3.6 13.5V11H4.7A1.7 1.7 0 0 1 3 9.3V4.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M8 2.5L14 13H2L8 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 6.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="11.2" r="0.85" fill="currentColor" />
    </svg>
  );
}

/** Side colours from brief §9. */
export const SIDE_COLORS: Record<v2.PersonSide, string> = {
  product: '#2F54C8',
  engineering: '#B4480D',
  qa: '#0F7B6C',
  sales: '#7A3CD6',
};

/**
 * Person avatar with side colour + shape (brief §9):
 * product = circle (#2F54C8), engineering = rounded square (#B4480D), sales = diamond (#7A3CD6).
 */
export function PersonAvatar({ name, side, size = 24 }: { name: string; side: v2.PersonSide; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const color = SIDE_COLORS[side];
  return (
    <span
      className={`v2-avatar v2-avatar-${side}`}
      style={{ width: size, height: size, color }}
      data-side={side}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 24 24" className="v2-avatar-shape">
        {side === 'product' && <circle cx="12" cy="12" r="11" fill="currentColor" />}
        {side === 'engineering' && <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="currentColor" />}
        {side === 'sales' && <polygon points="12,1 23,12 12,23 1,12" fill="currentColor" />}
      </svg>
      <span className="v2-avatar-initial">{initial}</span>
    </span>
  );
}

/** Format a timestamp as HH:MM (24-hour local time, matching demoTime). */
export function formatTime(at: number): string {
  const d = new Date(at);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}
