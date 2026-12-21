import { MarkdownBody } from '../../../blocks/MarkdownBlock';

/**
 * Brief text inside the Plan. The details panel renders it as markdown (lists, bold, links, code);
 * the small canvas cards keep plain text.
 */
export function PlanText({ text, className, rich = false }: { text: string; className: string; rich?: boolean }) {
  if (!rich) return <p className={className}>{text}</p>;
  return (
    <div className={`${className} v5-plan-md`}>
      <MarkdownBody text={text} />
    </div>
  );
}
