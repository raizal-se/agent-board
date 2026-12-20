import { v2 } from '@agent-board/model';
import { marked } from 'marked';
import { MarkdownBody } from '../../blocks/MarkdownBlock';

export function Story({ update, state, sourceCount, pending, onWorkshop, onRead, onPlan, onTasks }: {
  update: string;
  state: v2.EpicState;
  sourceCount: number;
  pending: boolean;
  onWorkshop: () => void;
  onRead: () => void;
  onPlan: () => void;
  onTasks: () => void;
}) {
  const draft = v2.workshopBriefs(state)[0];
  const tokens = marked.lexer(draft?.content ?? '');
  const title = tokens.find(t => t.type === 'heading');
  const lead = tokens.find(t => t.type === 'paragraph' && !t.text.startsWith('!['));
  const diagram = tokens.find(t => t.type === 'code' && t.lang === 'mermaid');
  const plan = v2.planStatus(state);
  const agreed = plan.status === 'agreed';
  const goal = state.epic?.goal?.trim() || state.epic?.problem?.trim();
  const tasks = state.tasks.length;
  const version = draft && 'Brief v' + v2.briefVersion(draft);
  function nextStep() {
    if (agreed && tasks) return {
      label: 'Open task map', action: onTasks, hint: 'Follow the dependencies to find work you can start.',
    };
    if (pending) return {
      label: 'Check progress', action: onWorkshop, hint: 'Your request is in Workshop. You can keep adding material while you wait.',
    };
    if (draft) return {
      label: 'Read ' + version, action: onRead, hint: 'Check the draft against its sources, then review the plan with your team.',
    };
    if (sourceCount) return {
      label: 'Prepare the brief', action: onWorkshop, hint: 'Check the sources in Workshop, then ask your agent to write the first brief.',
    };
    if (goal) return {
      label: 'Review plan', action: onPlan, hint: 'Read the proposed outcome and check what still needs agreement.',
    };
    return {
      label: 'Add materials', action: onWorkshop, hint: 'Start in Workshop with a document, a screenshot or a note. An agent can turn those sources into a first brief.',
    };
  }
  const next = nextStep();

  return <section className="story" data-testid="story" aria-label="Story">
    <div className="story-layout">
      <article>
        <span className="ep-k">{draft ? version + ' · Draft' : 'Story'}</span>
        <h1>{(title?.type === 'heading' && title.text) || state.epic?.title || 'What are we building?'}</h1>
        {lead?.type === 'paragraph' ? <MarkdownBody text={lead.raw} /> :
          <p>{goal || 'Collect what the team knows, agree on the outcome and decide where to start.'}</p>}
        <div className="story-next">
          <button className="v2-btn v2-btn-primary" onClick={next.action}>{next.label}</button>
          <span>{next.hint}</span>
        </div>
        {diagram && <div className="story-figure"><MarkdownBody text={diagram.raw} /></div>}
      </article>
      <aside aria-label="Planning steps">
        <h2>Planning steps</h2>
        <ol>
          <li><button onClick={onWorkshop}>Workshop</button>
            <span>{sourceCount ? sourceCount + (sourceCount === 1 ? ' source' : ' sources') : 'Add the first source'}</span>
            {update && <span className="story-update">{update}</span>}</li>
          <li><button onClick={draft ? onRead : onWorkshop}>{version || 'First brief'}</button>
            <span>{pending ? 'Request pending' : draft ? 'Draft ready to read' : 'Generate from Workshop'}</span></li>
          <li><button onClick={onPlan}>Plan review</button>
            <span>{agreed ? 'Agreed' : plan.status === 'in-review' ? 'In review' : 'Awaiting agreement'}</span></li>
          <li><button onClick={onTasks}>Task map</button>
            <span>{tasks ? tasks + (tasks === 1 ? ' task' : ' tasks') : 'No tasks yet'}</span></li>
        </ol>
      </aside>
    </div>
  </section>;
}
