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
 * Pay). A balance above what is owed now ticks nothing. What the balance asks for: typing it ticks
 * no more than dueCount of these.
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

/**
 * How many of the tickable installments, oldest first, are already due: due on or before `today`
 * (Manila's day, YYYY-MM-DD). Typing the NR balance never ticks past them (Raf, 2026-12-16: staff
 * posted 54 installments that were not due yet from one typed balance). It stops at the first one
 * due after today, so a schedule out of date order can only stop earlier. The server holds the same
 * line (PostSeveralInstallmentsService: not yet due only with pay_ahead).
 */
export function dueCount(dueDates: string[], today: string): number {
  const firstNotDue = dueDates.findIndex((due) => due.slice(0, 10) > today);
  return firstNotDue < 0 ? dueDates.length : firstNotDue;
}

/**
 * What typing the NR balance ticks: the installments the balance asks for (ticksForBalance), no
 * further than the last one already due (dueCount). `dueCents` and `dueDates` are the tickable
 * installments, oldest first.
 */
export function typedTicks(dueCents: number[], dueDates: string[], today: string, balanceNowCents: number, nrCents: number): number {
  return Math.min(ticksForBalance(dueCents, balanceNowCents, nrCents).count, dueCount(dueDates, today));
}

/**
 * The installments the typed NR balance still needs but typing did not tick: `count` of them, the
 * latest due `throughDue`. `notDue` of them are not due yet: all of them on a schedule in date order,
 * fewer when a later installment carries an earlier due date (it cannot be ticked before the one
 * ahead of it).
 */
export interface HeldBack {
  count: number;
  notDue: number;
  throughDue: string;
}

/**
 * What is held back with `count` installments ticked, when the typed balance asks for `fullCount`.
 * Null while a due installment is still unticked (staff unticked it: that is not a matter of due
 * dates), when the balance asks for no more, or when none of the ones it asks for is not yet due.
 */
export function heldBack(dueDates: string[], today: string, count: number, fullCount: number): HeldBack | null {
  if (fullCount <= count || count < dueCount(dueDates, today)) return null;
  const held = dueDates.slice(count, fullCount).map((due) => due.slice(0, 10));
  const notDue = held.filter((due) => due > today).length;
  if (notDue === 0) return null;
  return { count: held.length, notDue, throughDue: held.reduce((latest, due) => (due > latest ? due : latest)) };
}

/** The earliest of these due dates as Y-m-d, null for none: a schedule is not always in date order. */
export function earliestDue(dueDates: string[]): string | null {
  if (dueDates.length === 0) return null;
  return dueDates.map((due) => due.slice(0, 10)).reduce((first, due) => (due < first ? due : first));
}

/** What the NR balance says about the ticked rows, for the panel's one status line. */
export type BalanceVerdict =
  | { kind: 'none' }
  | { kind: 'invalid' }
  | { kind: 'tooHigh'; nowCents: number }
  | { kind: 'match'; nrCents: number }
  | { kind: 'notDue'; afterCents: number; count: number; notDue: number; throughDue: string }
  | { kind: 'above'; afterCents: number; leftCents: number }
  | { kind: 'below'; belowCents: number };

/**
 * `afterCents` is what the ticked rows leave. `held` is set when the balance needs installments that
 * are not due yet: the line then names them, instead of sending a gap of several installments to
 * Proceed to Pay as 'above' does for the part of one.
 */
export function balanceVerdict(nrText: string, balanceNowCents: number, afterCents: number, held: HeldBack | null): BalanceVerdict {
  if (nrText.trim() === '') return { kind: 'none' };
  const nrCents = pesoToCents(nrText);
  if (nrCents === null) return { kind: 'invalid' };
  if (nrCents > balanceNowCents) return { kind: 'tooHigh', nowCents: balanceNowCents };
  if (afterCents === nrCents) return { kind: 'match', nrCents };
  if (afterCents < nrCents) return { kind: 'below', belowCents: nrCents - afterCents };
  if (held) return { kind: 'notDue', afterCents, ...held };
  return { kind: 'above', afterCents, leftCents: afterCents - nrCents };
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
