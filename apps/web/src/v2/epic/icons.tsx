import type { v2 } from '@agent-board/model';
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Check mark for approved tasks and filled approval slots. */
export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.2 8.4L6.5 11.6L12.8 4.6" />
    </Icon>
  );
}

/** Right arrow for the order strip and links. */
export function ArrowRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 8H13" />
      <path d="M9.5 4.5L13 8L9.5 11.5" />
    </Icon>
  );
}

/** Question mark for open questions. */
export function QuestionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.2 6.3a1.9 1.9 0 0 1 3.6.7c0 1.2-1.8 1.4-1.8 2.6" />
      <circle cx="8" cy="11.8" r="0.6" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/** Warning triangle for changed notices. */
export function TriangleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 2.4L14 13H2L8 2.4Z" />
      <path d="M8 6.4V9.3" />
      <circle cx="8" cy="11.2" r="0.6" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/** Bot icon for agent messages and working status. */
export function BotIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="4.5" width="11" height="8.5" rx="2.2" />
      <path d="M8 2v2.5" />
      <circle cx="6" cy="8.7" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="10" cy="8.7" r="0.9" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/** Page component icon (HTML). */
export function PageIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.6" />
      <path d="M2.2 5.8H13.8" />
    </Icon>
  );
}

/** Diagram component icon (Mermaid). */
export function DiagramIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2" y="2.5" width="4.5" height="3.6" rx="0.8" />
      <rect x="9.5" y="9.9" width="4.5" height="3.6" rx="0.8" />
      <path d="M6.5 4.3H10.5V9.9" />
    </Icon>
  );
}

/** Markdown component icon. */
export function MarkdownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 3.2H10.2L13 6V12.8H3V3.2Z" />
      <path d="M5.2 8.2H10.8" />
      <path d="M5.2 10.6H9" />
    </Icon>
  );
}

/** Link icon for confirmed/suggested dependencies. */
export function LinkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.4 9.6L9.6 6.4" />
      <path d="M5.2 7.2L3.8 8.6a2.3 2.3 0 0 0 3.2 3.2l1.4-1.4" />
      <path d="M10.8 8.8l1.4-1.4a2.3 2.3 0 0 0-3.2-3.2L7.6 5.6" />
    </Icon>
  );
}

/** Close icon (X). */
export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4L12 12" />
      <path d="M12 4L4 12" />
    </Icon>
  );
}

/** Send icon for chat composer. */
export function SendIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 8L13.5 3L10.5 13.5L7.6 9.3L2.5 8Z" />
    </Icon>
  );
}

/** Brief / document icon. */
export function BriefIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="2.2" width="10" height="11.6" rx="1.4" />
      <path d="M5.5 5.4H10.5" />
      <path d="M5.5 8.2H10.5" />
      <path d="M5.5 11H8.5" />
    </Icon>
  );
}

/** Component type icon lookup. */
export function ComponentTypeIcon({ type, size = 14 }: { type: v2.ComponentType; size?: number }) {
  if (type === 'page') return <PageIcon size={size} />;
  if (type === 'diagram') return <DiagramIcon size={size} />;
  return <MarkdownIcon size={size} />;
}
