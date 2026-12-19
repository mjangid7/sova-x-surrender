/**
 * Limits failed founder sign-ins: a few per network address, and a ceiling across all
 * addresses, per 15 minutes. Counts live in this server's memory, so each server instance
 * keeps its own; with the one small instance the beta needs, that is enough to stop
 * password guessing. A successful sign-in does not reset the global count.
 */
export interface ThrottleOptions {
  perAddress: number;
  overall: number;
  windowMs: number;
}

export const SIGN_IN_LIMITS: ThrottleOptions = {
  perAddress: 5,
  overall: 30,
  windowMs: 15 * 60 * 1000,
};

export class FailureThrottle {
  private readonly failures = new Map<string, number[]>();
  private all: number[] = [];

  constructor(private readonly options: ThrottleOptions = SIGN_IN_LIMITS) {}

  private recent(list: number[], now: number): number[] {
    return list.filter((t) => now - t < this.options.windowMs);
  }

  /** Whether this address may try again now. */
  allowed(address: string, now = Date.now()): boolean {
    this.all = this.recent(this.all, now);
    const mine = this.recent(this.failures.get(address) ?? [], now);
    if (mine.length) this.failures.set(address, mine);
    else this.failures.delete(address);
    return mine.length < this.options.perAddress && this.all.length < this.options.overall;
  }

  fail(address: string, now = Date.now()): void {
    this.failures.set(address, [...this.recent(this.failures.get(address) ?? [], now), now]);
    this.all = [...this.recent(this.all, now), now];
  }

  succeed(address: string): void {
    this.failures.delete(address);
  }
}

/** The caller's address as the host's proxy reports it; "unknown" when it doesn't. */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

/** One throttle per server process. */
export const signInThrottle = new FailureThrottle();
