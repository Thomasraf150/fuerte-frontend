import React, { useEffect, useRef } from 'react';
import Button from '@/components/Button';
import { longDay, peso } from '@/utils/scheduleRowState';
import { dayRange, monthName } from '@/utils/paySeveral';

/**
 * The summary staff check before a money action (NN/g confirmation dialogs; WCAG G98, summary before
 * submit): how many, which dates, the date paid, the cash, the balance left, and how to undo. Opens on
 * Go back, so an Enter typed out of habit does not post. Escape and the backdrop go back too.
 * Animated with the Web Animations API, as NoticeDialog is (no animation dependency in this app),
 * and not at all under prefers-reduced-motion.
 */
interface Props {
  count: number;
  firstDue: string;
  lastDue: string;
  datePaid: string;
  collectedCents: number;
  interestCents: number;
  afterCents: number;
  /** Ticked installments the server will charge a late-payment penalty on, for this date. */
  lateCount: number;
  /** Ticked installments that are not due yet (posted as paid ahead), and the first one's due date. */
  aheadCount: number;
  aheadFirstDue: string | null;
  borrower: string;
  loanRef: string;
  posting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}


const PaySeveralConfirm: React.FC<Props> = (p) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const plural = p.count === 1 ? 'payment' : 'payments';

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    backRef.current?.focus();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && panelRef.current?.animate) {
      panelRef.current.animate(
        [{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }],
        { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
    return () => opener?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !p.posting) {
      e.stopPropagation();
      p.onCancel();
    }
    // Keep Tab inside the dialog: its only stops are the two buttons.
    if (e.key === 'Tab') {
      const stops = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
      if (stops.length === 0) return;
      const at = stops.indexOf(document.activeElement as HTMLButtonElement);
      const next = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at === stops.length - 1 ? 0 : at + 1);
      e.preventDefault();
      stops[next].focus();
    }
  };

  const row = (label: string, value: React.ReactNode) => (
    <tr className="border-b border-stroke last:border-0 dark:border-strokedark">
      <th scope="row" className="py-2 pr-4 text-left font-normal text-body dark:text-bodydark">{label}</th>
      <td className="py-2 text-right tabular-nums text-black dark:text-white">{value}</td>
    </tr>
  );

  return (
    <div
      className="fixed inset-0 z-[1000] grid place-items-end bg-ink/50 p-0 sm:place-items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !p.posting) p.onCancel(); }}
      onKeyDown={onKeyDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-several-confirm-title"
        aria-describedby="pay-several-confirm-note"
        className="w-full max-w-md rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl dark:bg-boxdark"
      >
        <div className="border-b border-stroke px-6 pb-3 pt-5 dark:border-strokedark">
          <h2 id="pay-several-confirm-title" className="font-display text-2xl font-semibold text-black dark:text-white">Post {p.count} {plural}?</h2>
          <p className="mt-1 text-sm uppercase text-body dark:text-bodydark">{p.borrower} · {p.loanRef}</p>
        </div>
        <table className="mx-6 my-3 w-[calc(100%-3rem)] text-sm">
          <tbody>
            {row('Installments', `${dayRange(p.firstDue, p.lastDue, longDay)} (${p.count})`)}
            {row('Client paid on', longDay(p.datePaid))}
            {row('Collected', peso(p.collectedCents))}
            {row('of which interest', peso(p.interestCents))}
            {row('Late-payment penalty', p.lateCount > 0
              ? <b className="rounded bg-[#FBEFD2] px-2 py-0.5 text-[#6B4C0E] dark:bg-[#3B3020] dark:text-[#E9BE60]">Added for {p.lateCount} at the last due</b>
              : 'None')}
            {row('Not yet due', p.aheadCount > 0 && p.aheadFirstDue
              ? <b className="rounded bg-[#FBEFD2] px-2 py-0.5 text-[#6B4C0E] dark:bg-[#3B3020] dark:text-[#E9BE60]">{p.aheadCount} paid ahead, from {longDay(p.aheadFirstDue)}</b>
              : 'None')}
            <tr>
              <th scope="row" className="border-t-4 border-double border-ink pt-2 text-left text-base font-semibold text-black dark:border-bodydark dark:text-white">Balance after posting</th>
              <td className="border-t-4 border-double border-ink pt-2 text-right text-base font-semibold tabular-nums text-black dark:border-bodydark dark:text-white">{peso(p.afterCents)}</td>
            </tr>
          </tbody>
        </table>
        <p id="pay-several-confirm-note" className="mx-6 rounded-lg bg-whiten px-3 py-2 text-sm text-black dark:bg-meta-4 dark:text-white">
          This makes <b>{p.count} Cash Receipts {p.count === 1 ? 'entry' : 'entries'}</b> in <b>{monthName(p.datePaid)}</b>&apos;s books. If one installment can&apos;t be posted, none are.
          A payment posted by mistake is undone with <b>Reverse</b> on its row, or <b>Reverse several</b> for more than one.
        </p>
        <div className="flex gap-2 px-6 pb-5 pt-4">
          <Button ref={backRef} variant="secondary" onClick={p.onCancel} disabled={p.posting} className="flex-1 sm:flex-none">Go back</Button>
          <Button variant="primary" onClick={p.onConfirm} disabled={p.posting} className="flex-[2] sm:ml-auto sm:flex-none">
            {p.posting ? 'Posting…' : `Post ${p.count} ${plural}`}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PaySeveralConfirm;
