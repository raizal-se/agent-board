import type { v2 } from '@agent-board/model';
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 14, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Browser window icon for HTML page components. */
export function PageIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2" y="2.5" width="12" height="11" rx="1.8" />
      <line x1="2" y1="5.8" x2="14" y2="5.8" />
    </Svg>
  );
}

/** Connected nodes icon for Mermaid diagram components. */
export function DiagramIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="1.8" y="2.5" width="4.4" height="3.8" rx="0.9" />
      <rect x="9.8" y="9.7" width="4.4" height="3.8" rx="0.9" />
      <path d="M6.2 4.4H11a1 1 0 0 1 1 1v4.3" />
    </Svg>
  );
}

/** Document lines icon for Markdown components. */
export function MarkdownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.5" y="2" width="11" height="12" rx="1.6" />
      <line x1="5" y1="5.5" x2="11" y2="5.5" />
      <line x1="5" y1="8.3" x2="11" y2="8.3" />
      <line x1="5" y1="11.1" x2="8.5" y2="11.1" />
    </Svg>
  );
}

/** Bot mark for agent-authored items and messages. */
export function BotIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <line x1="8" y1="2" x2="8" y2="4.2" />
      <rect x="2.5" y="4.2" width="11" height="8.8" rx="2.2" />
      <circle cx="6" cy="8.6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="10" cy="8.6" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Check icon for approved / decided states. */
export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.2 8.4L6.4 11.6L12.8 4.8" />
    </Svg>
  );
}

/** Question mark icon for open questions. */
export function QuestionIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5.8 6a2.3 2.3 0 0 1 4.4.8c0 1.4-2.2 1.8-2.2 3.1" />
      <circle cx="8" cy="12.4" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Right arrow icon for order strips (replaces Unicode arrows). */
export function ArrowRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <line x1="2.5" y1="8" x2="13" y2="8" />
      <path d="M9.4 4.4L13 8L9.4 11.6" />
    </Svg>
  );
}

/** Dots icon for agent working / waiting states. */
export function DotsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="4" cy="8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="8" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Minus icon for resolved threads. */
export function MinusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <line x1="3.5" y1="8" x2="12.5" y2="8" />
    </Svg>
  );
}

/** Triangle icon for changed / approval-reset notices. */
export function TriangleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 2.4L14 13H2L8 2.4Z" />
      <line x1="8" y1="6.4" x2="8" y2="9.6" />
      <circle cx="8" cy="11.4" r="0.7" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Star icon for task cover indicator. */
export function CoverIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props}>
      <path
        d="M8 2.2l1.8 3.6 4 .6-2.9 2.8.7 4L8 11.3 4.4 13.2l.7-4-2.9-2.8 4-.6L8 2.2Z"
        fill={filled ? 'currentColor' : 'none'}
      />
    </Svg>
  );
}

/** Close (X) icon. */
export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <line x1="4" y1="4" x2="12" y2="12" />
      <line x1="12" y1="4" x2="4" y2="12" />
    </Svg>
  );
}

/** Side colour and shape from brief §9: product circle, engineering rounded square, sales diamond. */
export const SIDE_STYLE: Record<v2.PersonSide, { color: string; shape: 'circle' | 'square' | 'diamond'; label: string }> = {
  product: { color: '#2F54C8', shape: 'circle', label: 'Product' },
  engineering: { color: '#B4480D', shape: 'square', label: 'Engineering' },
  qa: { color: '#0F7B6C', shape: 'square', label: 'QA' },
  sales: { color: '#7A3CD6', shape: 'diamond', label: 'Sales' },
};

export function SideAvatar({ name, side, size = 22 }: { name: string; side: v2.PersonSide; size?: number }) {
  const { color, shape } = SIDE_STYLE[side];
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <span
      className={`v2-avatar v2-avatar-${shape}`}
      style={{ width: size, height: size, backgroundColor: color }}
      title={`${name} (${SIDE_STYLE[side].label})`}
      aria-label={`${name}, ${SIDE_STYLE[side].label}`}
    >
      <span className="v2-avatar-letter">{initial}</span>
    </span>
  );
}

export function ComponentTypeIcon({ type, size = 14 }: { type: v2.ComponentType; size?: number }) {
  if (type === 'page') return <PageIcon size={size} />;
  if (type === 'diagram') return <DiagramIcon size={size} />;
  return <MarkdownIcon size={size} />;
}

/** The agent-board mark: two columns, as in the design's top bar. */
export function LogoMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.6" aria-hidden="true">
      <rect x="2" y="2" width="5" height="12" rx="1" />
      <rect x="9" y="2" width="5" height="7" rx="1" />
    </svg>
  );
}

/** The order strip's long arrow ("must be done before"). */
export function OrderArrow() {
  return (
    <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true" className="v2-order-arrow">
      <path d="M0 5h18M14 1l5 4-5 4" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}
