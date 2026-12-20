/** After this long on "Looking for the people on this board…" the join screen says why and offers Try again. */
export const STUCK_AFTER_MS = 10_000;
/** Join the room again on its own while still looking: 10 s, 20 s, 40 s, then every 60 s. */
export const RETRY_FIRST_MS = 10_000;
export const RETRY_MAX_MS = 60_000;

/** The wait before automatic retry number `n` (0 based). */
export function retryDelay(n: number): number {
  return Math.min(RETRY_FIRST_MS * 2 ** n, RETRY_MAX_MS);
}

/** "0:25", "1:05", "12:00". */
export function waitedText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface JoinRetryOptions {
  /** Leave the room and join it again. */
  reconnect: () => Promise<void> | void;
  /** Called every second while it runs, so the screen can show the time waited. */
  onTick?: () => void;
  now?: () => number;
}

/**
 * The clock of a guest that looks for the people on the board: how long it has waited, and a
 * room rejoin with backoff while nobody answers. Try again rejoins now and starts the backoff over.
 */
export class JoinRetry {
  private readonly now: () => number;
  private readonly startedAt: number;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private tickTimer: ReturnType<typeof setInterval> | undefined;
  private busy = false;
  private stopped = false;

  constructor(private readonly o: JoinRetryOptions) {
    this.now = o.now ?? Date.now;
    this.startedAt = this.now();
    this.tickTimer = setInterval(() => o.onTick?.(), 1_000);
    this.schedule();
  }

  /** Time on this screen. */
  waited(): number {
    return this.now() - this.startedAt;
  }

  stuck(): boolean {
    return this.waited() >= STUCK_AFTER_MS;
  }

  /** Try again: rejoin now; the next automatic try comes after the first delay again. */
  retryNow(): void {
    this.attempt = 0;
    void this.run();
  }

  private schedule() {
    clearTimeout(this.retryTimer);
    if (this.stopped) return;
    this.retryTimer = setTimeout(() => {
      this.attempt++;
      void this.run();
    }, retryDelay(this.attempt));
  }

  private async run() {
    // A rejoin still running schedules the next try when it ends.
    if (this.stopped || this.busy) return;
    clearTimeout(this.retryTimer);
    this.busy = true;
    try {
      await this.o.reconnect();
    } catch {
      // The next try comes on the schedule.
    } finally {
      this.busy = false;
    }
    this.schedule();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.tickTimer);
  }
}
