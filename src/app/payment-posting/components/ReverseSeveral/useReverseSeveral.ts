import { useCallback, useMemo, useState } from 'react';
import type { DataRowLoanSchedules } from '@/utils/DataTypes';
import type { ScheduleRowView } from '@/utils/scheduleRowState';
import { useRowSelection } from '@/hooks/useRowSelection';

/** The server's cap (PostedPaymentReversalService::MAX_INSTALLMENTS): a whole loan. */
export const REVERSE_MAX = 120;

const cents = (v: unknown): number => Math.round(Number(v ?? 0) * 100);
const idOf = (row: DataRowLoanSchedules): string => String(row.id);

/** One ticked installment as the review shows it. */
export interface ReverseLine {
  index: number;
  id: string;
  due: string;
  postedOn: string | null;
  paidCents: number;
  interestCents: number;
}

/**
 * Reverse several's state for one loan (2026-12-16): on/off and which posted installments are
 * ticked. A row can be ticked exactly where its own Reverse button shows (a payment exists), so bulk
 * is never wider than single; any of them, in any order, as single allows. Ticks are kept by
 * installment id (useRowSelection), so they survive the schedule being fetched again after a refusal.
 */
export function useReverseSeveral(rows: DataRowLoanSchedules[] | undefined, views: ScheduleRowView[]) {
  const [on, setOn] = useState(false);
  const sel = useRowSelection<DataRowLoanSchedules>(idOf, REVERSE_MAX);

  const indexes = useMemo(
    () => (rows ?? []).map((_, i) => i).filter((i) => Boolean(views[i]?.hasPayments)),
    [rows, views],
  );
  const posted = useMemo(() => indexes.map((i) => (rows ?? [])[i]), [indexes, rows]);

  /** The ticked installments in schedule order (oldest first), with what the review shows. */
  const lines: ReverseLine[] = indexes
    .filter((i) => sel.isTicked((rows ?? [])[i]))
    .map((i) => {
      const row = (rows ?? [])[i];
      const interestCents = (row.loan_payments ?? [])
        .filter((p) => p.description === 'UDI')
        .reduce((sum, p) => sum + cents(p.amount), 0);
      return {
        index: i,
        id: idOf(row),
        due: String(row.due_date ?? '').slice(0, 10),
        postedOn: views[i]?.paidOn ?? null,
        paidCents: views[i]?.paidCents ?? 0,
        interestCents,
      };
    });
  const tickedSet = new Set(lines.map((l) => l.index));
  const paidCents = lines.reduce((sum, l) => sum + l.paidCents, 0);
  const interestCents = lines.reduce((sum, l) => sum + l.interestCents, 0);
  const balanceNowCents = views.reduce(
    (sum, v, i) => (String((rows ?? [])[i]?.is_deleted ?? '0') === '1' ? sum : sum + v.dueCents),
    0,
  );
  const allTicked = posted.length > 0 && lines.length === posted.length;

  const { clear } = sel;
  const open = useCallback(() => { clear(); setOn(true); }, [clear]);
  const close = useCallback(() => { clear(); setOn(false); }, [clear]);

  return {
    on,
    open,
    close,
    /** Row indexes that have a payment to reverse. */
    indexes,
    lines,
    tickedSet,
    count: lines.length,
    allTicked,
    paidCents,
    interestCents,
    balanceNowCents,
    afterCents: balanceNowCents + paidCents,
    toggleRow: (i: number) => sel.toggle((rows ?? [])[i]),
    /** Tick every posted installment; untick them all when all are ticked. */
    toggleAll: () => sel.togglePage(posted),
  };
}

export type ReverseSeveralState = ReturnType<typeof useReverseSeveral>;
