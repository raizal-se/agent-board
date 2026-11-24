import type { Side } from '@agent-board/model';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';

/** The frame of a dialog: Esc and a press-and-release on the backdrop cancel. */
function Dialog({
  title,
  testId,
  onCancel,
  onSubmit,
  children,
  submit,
  danger,
  aside,
}: {
  title: string;
  testId: string;
  onCancel: () => void;
  onSubmit: () => void;
  children: ReactNode;
  submit: string;
  /** The submit button deletes something. It gets the focus: Esc cancels, Enter confirms. */
  danger?: boolean;
  /** A button at the left of the actions (a delete). */
  aside?: ReactNode;
}) {
  const pressedOutside = useRef(false);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };
  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedOutside.current) onCancel();
      }}
    >
      <form
        className="dialog dialog-wide"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        onKeyDown={onKey}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <h2 className="dialog-title">{title}</h2>
        <div className="dialog-scroll">{children}</div>
        <div className="dialog-actions">
          {aside && <div className="dialog-aside">{aside}</div>}
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} data-testid="dialog-save" autoFocus={danger}>
            {submit}
          </button>
        </div>
      </form>
    </div>
  );
}

function useFocusFirst() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}

export interface Choice {
  id: string;
  label: string;
  /** A second line, quieter. */
  note?: string;
}

export interface Field {
  name: string;
  label: string;
  multiline?: boolean;
  /** The dialog does not save while this field is empty. */
  required?: boolean;
}

/** A few text fields: the brief, or the title and goal of a slice. */
export function FieldsDialog({
  title,
  testId,
  fields,
  initial,
  submit,
  onSubmit,
  onCancel,
}: {
  title: string;
  testId: string;
  fields: Field[];
  initial: Record<string, string>;
  submit: string;
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(initial);
  const first = useFocusFirst();
  const firstArea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (fields[0]?.multiline) firstArea.current?.focus();
  }, [fields]);
  const missing = fields.some((f) => f.required && !(values[f.name] ?? '').trim());
  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));
  return (
    <Dialog title={title} testId={testId} submit={submit} onCancel={onCancel} onSubmit={() => !missing && onSubmit(values)}>
      {fields.map((f, i) => (
        <label key={f.name} className="dialog-field">
          <span>{f.label}</span>
          {f.multiline ? (
            <textarea ref={i === 0 ? firstArea : undefined} name={f.name} rows={3} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
          ) : (
            <input ref={i === 0 ? first : undefined} name={f.name} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
          )}
        </label>
      ))}
      {missing && <span className="dialog-warn">Fill in the fields with a star.</span>}
    </Dialog>
  );
}

/** "Ask a question": to which side, and the text. */
export function AskDialog({ title, initialTo, onSubmit, onCancel }: { title: string; initialTo: Side; onSubmit: (q: { to: Side; ask: string }) => void; onCancel: () => void }) {
  const [to, setTo] = useState<Side>(initialTo);
  const [ask, setAsk] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <Dialog title={title} testId="ask-dialog" submit="Ask" onCancel={onCancel} onSubmit={() => ask.trim() && onSubmit({ to, ask: ask.trim() })}>
      <div className="dialog-field" role="radiogroup" aria-label="To">
        <span>To</span>
        <div className="side-pick">
          {(['product', 'engineering'] as const).map((s) => (
            <label key={s} className="choice">
              <input type="radio" name="to" value={s} checked={to === s} onChange={() => setTo(s)} />
              <span>{s}</span>
            </label>
          ))}
        </div>
      </div>
      <label className="dialog-field">
        <span>Question</span>
        <textarea ref={ref} name="ask" rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} />
      </label>
    </Dialog>
  );
}

/** Pick one of a list: the story a card goes to. A tap on a row picks it. */
export function ChooseDialog({ title, label, choices, empty, onPick, onCancel }: { title: string; label: string; choices: Choice[]; empty: string; onPick: (id: string) => void; onCancel: () => void }) {
  return (
    <Dialog title={title} testId="choose-dialog" submit="Close" onCancel={onCancel} onSubmit={onCancel}>
      <div className="dialog-field">
        <span>{label}</span>
        {choices.length === 0 ? (
          <div className="dialog-empty">{empty}</div>
        ) : (
          <div className="choice-list">
            {choices.map((c) => (
              <button key={c.id} type="button" className="choice choice-button" data-testid="choice" onClick={() => onPick(c.id)}>
                <span className="choice-text">
                  <span>{c.label}</span>
                  {c.note && <span className="choice-note">{c.note}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** "Are you sure?" before a delete: the question, Cancel, and a red Delete button. */
export function ConfirmDialog({ title, text, confirm, onConfirm, onCancel }: { title: string; text: string; confirm: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Dialog title={title} testId="confirm-dialog" submit={confirm} danger onCancel={onCancel} onSubmit={onConfirm}>
      <div className="dialog-text" data-testid="confirm-text">
        {text}
      </div>
    </Dialog>
  );
}
