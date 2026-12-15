import { useId, type ReactNode } from 'react';

/**
 * A button that stays visible and focusable when disallowed, showing the `why` reason on hover
 * and keyboard focus (brief §2, §8).
 */
export function GuardedButton({
  allowed,
  why,
  active,
  className,
  onClick,
  testId,
  children,
}: {
  allowed: boolean;
  why?: string;
  active?: boolean;
  className: string;
  onClick: () => void;
  testId?: string;
  children: ReactNode;
}) {
  const tipId = useId();
  return (
    <span className="v2-tip-wrap">
      <button
        type="button"
        className={className}
        aria-disabled={allowed ? undefined : 'true'}
        aria-pressed={active === undefined ? undefined : active ? 'true' : 'false'}
        aria-describedby={!allowed && why ? tipId : undefined}
        title={!allowed && why ? why : undefined}
        data-testid={testId}
        onClick={() => {
          if (allowed) onClick();
        }}
      >
        {children}
      </button>
      {!allowed && why && (
        <span id={tipId} role="tooltip" className="v2-tip">
          {why}
        </span>
      )}
    </span>
  );
}
