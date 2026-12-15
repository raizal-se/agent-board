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
    <Icon strokeWidth={2.4} {...props}>
      <path d="M3 8.5l3.2 3L13 4.5" />
    </Icon>
  );
}

/** Right arrow for the order strip and links. */
export function ArrowRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2 8h11M9 4l4 4-4 4" />
    </Icon>
  );
}

/** Question mark for open questions. */
export function QuestionIcon(props: IconProps) {
  return (
    <Icon strokeWidth={2} {...props}>
      <path d="M5.8 5.8a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5v.4" />
      <circle cx="8" cy="12.6" r=".7" fill="currentColor" />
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
    <Icon strokeWidth={1.5} {...props}>
      <rect x="2.5" y="5" width="11" height="8" rx="2" />
      <path d="M8 2v3" />
    </Icon>
  );
}

/** Page component icon (HTML). */
export function PageIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.5} {...props}>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M2.5 6h11" />
    </Icon>
  );
}

/** Diagram component icon (Mermaid). */
export function DiagramIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.5} {...props}>
      <rect x="1.5" y="2" width="5.5" height="4" rx="1" />
      <rect x="9" y="10" width="5.5" height="4" rx="1" />
      <path d="M4.2 6v3a1 1 0 0 0 1 1H9" />
    </Icon>
  );
}

/** Markdown component icon. */
export function MarkdownIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.5} {...props}>
      <path d="M4 1.5h5.5l3 3v10H4z" />
      <path d="M6 8h4.5M6 11h4.5" />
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

/** Chevron for pickers. */
export function ChevronDownIcon(props: IconProps) {
  return (
    <Icon strokeWidth={2} {...props}>
      <path d="M4 6l4 4 4-4" />
    </Icon>
  );
}

/** Turn-down arrow used in flow previews. */
export function ReturnArrowIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 2v6a2 2 0 0 0 2 2h7M10 7l3 3-3 3" />
    </Icon>
  );
}

/** The agent-board logo mark: two columns of cards. */
export function LogoMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth={1.6} aria-hidden="true">
      <rect x="2" y="2" width="5" height="12" rx="1" />
      <rect x="9" y="2" width="5" height="7" rx="1" />
    </svg>
  );
}

/** Component type icon lookup. */
export function ComponentTypeIcon({ type, size = 14 }: { type: v2.ComponentType; size?: number }) {
  if (type === 'page') return <PageIcon size={size} />;
  if (type === 'diagram') return <DiagramIcon size={size} />;
  return <MarkdownIcon size={size} />;
}
