/**
 * The heights the parts of the board measured on this page: cards, the session bar, the brief,
 * the column heads and the questions. They stay on this page and out of the doc: two pages may
 * measure a card a few pixels apart, and the doc must not go back and forth between them.
 */
export class Heights {
  private readonly m = new Map<string, number>();
  private readonly subs = new Set<() => void>();
  private v = 0;

  get(id: string): number | undefined {
    return this.m.get(id);
  }

  /** A new height. Smaller changes than `slack` are left alone, so nothing twitches on rounding. */
  set(id: string, h: number, slack = 2): void {
    const want = Math.ceil(h);
    const old = this.m.get(id);
    if (old !== undefined && Math.abs(old - want) <= slack) return;
    this.m.set(id, want);
    this.v++;
    for (const cb of this.subs) cb();
  }

  version = () => this.v;

  subscribe = (cb: () => void): (() => void) => {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  };
}
