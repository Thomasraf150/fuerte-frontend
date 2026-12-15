import type { ScheduleRowView } from './scheduleRowState';

/**
 * Pay several (Heidi, 2026-12-14): which installments can be ticked, and how many to tick to bring the
 * loan down to the balance on the NR file. Display and selection only: the server re-checks every rule
 * (PostSeveralInstallmentsService) and posts each installment through the normal posting path.
 * Money is whole centavos (no float drift).
 *
 * Tickable = the open installments (something still due), oldest first in screen order (the server's
 * id order), up to the first one with something already paid: a part-paid installment is finished with
 * Proceed to Pay, and the ones after it cannot be ticked past it (no gaps).
 */
export interface Tickable {
  /** Row indexes that can be ticked, oldest first. Ticking is always a prefix of this list. */
  indexes: number[];
  /** Row index of a part-paid installment that stops the list, when there is one. */
  blockedAt: number | null;
}

export function tickable(views: ScheduleRowView[], deleted: boolean[] = []): Tickable {
  const indexes: number[] = [];
  for (let i = 0; i < views.length; i++) {
    const view = views[i];
    if (deleted[i] || view.dueCents <= 0) continue;
    if (view.paidCents > 0) return { indexes, blockedAt: i };
    indexes.push(i);
  }
  return { indexes, blockedAt: null };
}

export interface BalanceTicks {
  /** How many of the tickable installments to tick. */
  count: number;
  /** What is left on the PN after posting them. */
  afterCents: number;
}

/**
 * The most installments, oldest first, whose posting still leaves at least the NR balance: lands on
 * it exactly, or on the nearest figure above (the rest goes on the next installment with Proceed to
 * Pay). A balance above what is owed now ticks nothing.
 */
export function ticksForBalance(tickableDueCents: number[], balanceNowCents: number, nrBalanceCents: number): BalanceTicks {
  let afterCents = balanceNowCents;
  let count = 0;
  for (const due of tickableDueCents) {
    if (afterCents - due < nrBalanceCents) break;
    afterCents -= due;
    count++;
  }
  return { count, afterCents };
}

/** "97,500.00", "97500", "₱97,500.5" -> centavos; null when it is not a peso amount (2 decimals at most). */
export function pesoToCents(text: string): number | null {
  const clean = text.replace(/[₱,\s]/g, '');
  const match = /^(\d{1,10})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** "Jul 15 – Nov 15, 2026" (one year shown when both share it), from YYYY-MM-DD. */
export function dayRange(first: string, last: string, longDay: (ymd: string) => string): string {
  if (first === last) return longDay(first);
  const [a, b] = [longDay(first), longDay(last)];
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  return `${sameYear ? a.replace(/, \d{4}$/, '') : a} – ${b}`;
}

/** The late-payment penalty rule as getLoanSchedule sends it (AtmBorrowerDues). */
export interface PenaltyRule {
  from: string;
  graceDays: number;
}

const dayNumber = (ymd: string): number => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/**
 * Whether paying an installment in full on `datePaid` makes the server charge its late-payment
 * penalty at the loan's last due (AtmBorrowerDues::deferredPenalty): paid on or after the rule's
 * start date, and more than the grace days after the due date (the first charge falls on day
 * grace + 1). Only says whether; the server works out the amount.
 */
export function chargesLatePenalty(dueDate: string, datePaid: string, rule: PenaltyRule | null): boolean {
  if (!rule || !/^\d{4}-\d{2}-\d{2}$/.test(datePaid) || !/^\d{4}-\d{2}-\d{2}/.test(dueDate)) return false;
  if (datePaid < rule.from) return false;
  return dayNumber(datePaid) - dayNumber(dueDate.slice(0, 10)) > rule.graceDays;
}

/** "November 2026" from YYYY-MM-DD: the month whose books an entry dated that day goes into. */
export const monthName = (ymd: string): string =>
  new Date(`${ymd.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
