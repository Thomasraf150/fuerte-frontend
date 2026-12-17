import React from 'react';
import { RefreshCcw } from 'react-feather';
import Button from '@/components/Button';
import { peso } from '@/utils/scheduleRowState';
import type { ReverseSeveralState } from './useReverseSeveral';

/**
 * Reverse several's panel (2026-12-16), the destructive twin of Pay multiple's: the same place (beside
 * the schedule on 2xl, docked to the bottom of the screen below that so the button stays in reach,
 * 48px targets), in the danger colour instead of olive. One "tick every posted installment" box
 * (NN/g bulk actions: a select-all with the count it covers), a small ledger that ends on the balance
 * after reversing, and one button that names the count and opens the review (nothing is reversed
 * from here).
 */
interface Props {
  state: ReverseSeveralState;
  busy: boolean;
  onReview: () => void;
}

const ReverseSeveralPanel: React.FC<Props> = ({ state, busy, onReview }) => {
  const n = state.count;
  const posted = state.indexes.length;
  const plural = n === 1 ? 'payment' : 'payments';

  return (
    <section
      aria-labelledby="reverse-several-title"
      className="rounded-t-2xl border-t-2 border-danger bg-white shadow-[0_-8px_24px_rgba(40,38,26,0.12)] sm:rounded-2xl sm:border sm:border-stroke sm:border-t-danger 2xl:shadow-default dark:border-strokedark dark:bg-boxdark"
    >
      <div className="hidden border-b border-stroke px-6 py-4 2xl:block dark:border-strokedark">
        <h3 id="reverse-several-title" className="font-display text-xl font-semibold text-black dark:text-white">Reverse several payments</h3>
        <p className="mt-1 text-sm text-body dark:text-bodydark">
          Tick the installments whose payments were posted by mistake. Each ticked one is reversed whole, as its own Reverse button would.
        </p>
      </div>
      <h3 className="sr-only 2xl:hidden">Reverse several payments</h3>

      <div className="flex flex-col gap-3 px-4 py-3 sm:px-6 2xl:gap-4 2xl:py-5">
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-stroke px-3 text-sm font-semibold text-black lg:min-h-10 dark:border-strokedark dark:text-white">
          <input
            type="checkbox"
            className="h-5 w-5 cursor-pointer accent-danger"
            checked={state.allTicked}
            ref={(el) => { if (el) el.indeterminate = n > 0 && !state.allTicked; }}
            onChange={state.toggleAll}
            disabled={busy || posted === 0}
          />
          <span>Tick all {posted} posted</span>
          <span className="ml-auto text-xs font-normal tabular-nums text-body dark:text-bodydark" aria-live="polite">
            {n} of {posted} ticked
          </span>
        </label>

        <dl className="hidden text-sm tabular-nums 2xl:block">
          <div className="flex justify-between py-1"><dt className="text-body dark:text-bodydark">Balance now</dt><dd className="text-black dark:text-white">{peso(state.balanceNowCents).slice(1)}</dd></div>
          <div className="flex justify-between py-1">
            <dt className="text-body dark:text-bodydark">Back on the loan from <b className="text-black dark:text-white">{n}</b> {n === 1 ? 'installment' : 'installments'}</dt>
            <dd className="text-danger">+ {peso(state.paidCents).slice(1)}</dd>
          </div>
          <div className="flex justify-between py-0.5 text-xs"><dt className="pl-3 text-body dark:text-bodydark">of which interest</dt><dd className="text-body dark:text-bodydark">{peso(state.interestCents).slice(1)}</dd></div>
          <div className="mt-2 flex justify-between border-t-4 border-double border-ink pt-2 text-base font-semibold dark:border-bodydark">
            <dt className="text-black dark:text-white">Balance after reversing</dt><dd className="text-black dark:text-white">{peso(state.afterCents).slice(1)}</dd>
          </div>
        </dl>

        <ul className="hidden list-disc space-y-1 pl-5 text-sm text-body 2xl:block dark:text-bodydark">
          <li>Removes their <b className="text-black dark:text-white">Cash Receipts {n === 1 ? 'entry' : 'entries'}</b> from the books. Nothing new is posted.</li>
          <li>You give one reason; it is logged for each installment in Approvals → All decisions.</li>
        </ul>
      </div>

      <div className="flex gap-2 border-t border-stroke px-4 py-3 sm:px-6 dark:border-strokedark">
        <Button variant="secondary" onClick={state.close} disabled={busy} className="flex-1 2xl:flex-none">Cancel</Button>
        <Button variant="danger" onClick={onReview} disabled={n === 0 || busy} className="flex-[2] 2xl:ml-auto 2xl:flex-none">
          <RefreshCcw size={16} aria-hidden="true" />
          Review {n} {plural}
          <span className="tabular-nums 2xl:hidden"> · {peso(state.paidCents)}</span>
        </Button>
      </div>
    </section>
  );
};

export default ReverseSeveralPanel;
