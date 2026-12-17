import { useMemo, useState } from 'react';
import type { ScheduleRowView } from '@/utils/scheduleRowState';
import type { DataRowLoanSchedules } from '@/utils/DataTypes';
import { manilaToday } from '@/utils/sourceTracker';
import { peso } from '@/utils/scheduleRowState';
import { MIN_BUSINESS_DATE } from '@/constants/dateBounds';
import {
  balanceVerdict, chargesLatePenalty, dueCount, earliestDue, heldBack, pesoToCents, tickable, ticksForBalance, typedTicks,
  type BalanceVerdict, type PenaltyRule,
} from '@/utils/paySeveral';

export type { BalanceVerdict };

const cents = (v: unknown): number => Math.round(Number(v ?? 0) * 100);

/**
 * Pay several's state for one loan: on/off, how many of the tickable installments are ticked (always
 * the oldest ones: ticking a row ticks every older one), the NR balance typed and the date paid.
 *
 * Typing the balance ticks no further than the last installment already due (Raf, 2026-12-16). The
 * ones after it are ticked only by staff: a row's own box, or includeNotDue for the number the
 * balance still needs. Everything about them is read off the ticks (aheadSet, payAhead, held), never
 * stored, so retyping the balance always goes back to the due ones.
 */
export function usePaySeveral(
  rows: DataRowLoanSchedules[] | undefined,
  views: ScheduleRowView[],
  interestByRow: Array<{ amount?: unknown } | undefined>,
  penaltyRule: PenaltyRule | null,
) {
  const [on, setOn] = useState(false);
  const [count, setCount] = useState(0);
  const [nrText, setNrText] = useState('');
  // Empty on purpose: the date the client paid decides the late-payment penalty, so staff pick it
  // (the NR file's date for an old balance, Today for money just received). Never assumed.
  const [datePaid, setDatePaid] = useState('');

  const deleted = useMemo(() => (rows ?? []).map((r) => String(r?.is_deleted ?? '0') === '1'), [rows]);
  const { indexes, blockedAt } = useMemo(() => tickable(views, deleted), [views, deleted]);
  const balanceNowCents = useMemo(
    () => views.reduce((sum, v, i) => (deleted[i] ? sum : sum + v.dueCents), 0),
    [views, deleted],
  );

  const today = manilaToday();
  const dueOf = (i: number) => String(rows?.[i]?.due_date ?? '').slice(0, 10);
  const tickableCents = indexes.map((i) => views[i].dueCents);
  /** How many of the tickable installments are already due: as far as typing the balance ticks. */
  const dueDates = indexes.map(dueOf);
  const dueN = dueCount(dueDates, today);

  const ticked = indexes.slice(0, count);
  const tickedSet = new Set(ticked);
  const collectedCents = ticked.reduce((sum, i) => sum + views[i].dueCents, 0);
  const interestCents = ticked.reduce((sum, i) => sum + Math.max(0, cents(interestByRow[i]?.amount)), 0);
  const afterCents = balanceNowCents - collectedCents;
  // The server's window (MIN_BUSINESS_DATE to today). The input's min/max do not gate this: it is not in
  // a <form>, and Chrome commits a partial year (0002-12-14) on the first year digit typed.
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(datePaid) && datePaid >= MIN_BUSINESS_DATE && datePaid <= today;
  /** Ticked rows the server will charge a late-payment penalty on, for the date picked. */
  const lateSet = new Set(dateOk ? ticked.filter((i) => chargesLatePenalty(dueOf(i), datePaid, penaltyRule)) : []);
  /** Ticked rows that are not due yet: the server posts them only when told the client paid ahead. */
  const ahead = ticked.filter((i) => dueOf(i) > today);

  // With every due installment ticked, the not-yet-due ones the typed balance still needs.
  const nrCents = nrText.trim() === '' ? null : pesoToCents(nrText);
  const fullCount = nrCents === null || nrCents > balanceNowCents ? 0 : ticksForBalance(tickableCents, balanceNowCents, nrCents).count;
  const held = heldBack(dueDates, today, count, fullCount);
  const verdict = balanceVerdict(nrText, balanceNowCents, afterCents, held);

  /** Typing the NR balance ticks the oldest installments down to it, no further than the last one due. */
  const typeBalance = (text: string) => {
    setNrText(text);
    const typed = pesoToCents(text);
    if (typed === null || typed > balanceNowCents) {
      setCount(0);
      return;
    }
    setCount(typedTicks(tickableCents, dueDates, today, balanceNowCents, typed));
  };

  /** Staff's own step: also tick the not-yet-due installments the typed balance needs. */
  const includeNotDue = () => {
    if (held) setCount(count + held.count);
  };

  /**
   * Leaving the box fills in the centavos (100,000 -> 100,000.00); commas already come as you type
   * (typedAmount). The amount is the same, so hand-ticked rows stay as they are.
   */
  const tidyBalance = () => setNrText((text) => {
    const c = pesoToCents(text);
    return c === null ? text : peso(c).slice(1);
  });

  /** Ticking a row ticks every older one; unticking it unticks every newer one. */
  const toggleRow = (rowIndex: number, checked: boolean) => {
    const position = indexes.indexOf(rowIndex);
    if (position >= 0) setCount(checked ? position + 1 : position);
  };

  const open = () => { setOn(true); setCount(0); setNrText(''); setDatePaid(''); };
  const pickToday = () => setDatePaid(manilaToday());
  const close = () => { setOn(false); setCount(0); setNrText(''); };

  return {
    on, open, close,
    indexes, blockedAt, ticked, tickedSet,
    toggleRow, typeBalance, tidyBalance, nrText, verdict, includeNotDue, dueN,
    datePaid, setDatePaid, pickToday, dateOk, lateSet, today,
    aheadSet: new Set(ahead), aheadFirstDue: earliestDue(ahead.map(dueOf)), payAhead: ahead.length > 0,
    balanceNowCents, collectedCents, interestCents, afterCents,
    lastTickedIndex: ticked.length ? ticked[ticked.length - 1] : null,
  };
}

export type PaySeveralState = ReturnType<typeof usePaySeveral>;
