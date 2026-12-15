import { useMemo, useState } from 'react';
import type { ScheduleRowView } from '@/utils/scheduleRowState';
import type { DataRowLoanSchedules } from '@/utils/DataTypes';
import { manilaToday } from '@/utils/sourceTracker';
import { peso } from '@/utils/scheduleRowState';
import { MIN_BUSINESS_DATE } from '@/constants/dateBounds';
import { chargesLatePenalty, pesoToCents, tickable, ticksForBalance, type PenaltyRule } from '@/utils/paySeveral';

const cents = (v: unknown): number => Math.round(Number(v ?? 0) * 100);

/** What the NR balance says about the ticked rows, for the panel's one status line. */
export type BalanceVerdict =
  | { kind: 'none' }
  | { kind: 'invalid' }
  | { kind: 'tooHigh'; nowCents: number }
  | { kind: 'match'; nrCents: number }
  | { kind: 'above'; afterCents: number; leftCents: number }
  | { kind: 'below'; belowCents: number };

/**
 * Pay several's state for one loan: on/off, how many of the tickable installments are ticked (always
 * the oldest ones: ticking a row ticks every older one), the NR balance typed and the date paid.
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

  const ticked = indexes.slice(0, count);
  const tickedSet = new Set(ticked);
  const collectedCents = ticked.reduce((sum, i) => sum + views[i].dueCents, 0);
  const interestCents = ticked.reduce((sum, i) => sum + Math.max(0, cents(interestByRow[i]?.amount)), 0);
  const afterCents = balanceNowCents - collectedCents;
  const dueOf = (i: number) => String(rows?.[i]?.due_date ?? '').slice(0, 10);
  // The server's window (MIN_BUSINESS_DATE to today). The input's min/max do not gate this: it is not in
  // a <form>, and Chrome commits a partial year (0002-12-14) on the first year digit typed.
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(datePaid) && datePaid >= MIN_BUSINESS_DATE && datePaid <= manilaToday();
  /** Ticked rows the server will charge a late-payment penalty on, for the date picked. */
  const lateSet = new Set(dateOk ? ticked.filter((i) => chargesLatePenalty(dueOf(i), datePaid, penaltyRule)) : []);

  const nrCents = nrText.trim() === '' ? null : pesoToCents(nrText);
  const verdict: BalanceVerdict =
    nrText.trim() === '' ? { kind: 'none' }
      : nrCents === null ? { kind: 'invalid' }
        : nrCents > balanceNowCents ? { kind: 'tooHigh', nowCents: balanceNowCents }
          : afterCents === nrCents ? { kind: 'match', nrCents }
            : afterCents > nrCents ? { kind: 'above', afterCents, leftCents: afterCents - nrCents }
              : { kind: 'below', belowCents: nrCents - afterCents };

  /** Typing the NR balance ticks the oldest installments down to it. */
  const typeBalance = (text: string) => {
    setNrText(text);
    const typed = pesoToCents(text);
    if (typed === null || typed > balanceNowCents) {
      setCount(0);
      return;
    }
    setCount(ticksForBalance(indexes.map((i) => views[i].dueCents), balanceNowCents, typed).count);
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
    toggleRow, typeBalance, tidyBalance, nrText, verdict,
    datePaid, setDatePaid, pickToday, dateOk, lateSet,
    balanceNowCents, collectedCents, interestCents, afterCents,
    lastTickedIndex: ticked.length ? ticked[ticked.length - 1] : null,
  };
}

export type PaySeveralState = ReturnType<typeof usePaySeveral>;
