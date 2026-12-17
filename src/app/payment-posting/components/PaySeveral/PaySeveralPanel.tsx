import React from 'react';
import { AlertTriangle, CheckCircle, Info, RotateCw } from 'react-feather';
import Button from '@/components/Button';
import { PaySeveralDateField, PaySeveralDateNote } from './PaySeveralDate';
import { longDay, peso } from '@/utils/scheduleRowState';
import { typedAmount } from '@/app/atm-collections/lib';
import type { BalanceVerdict, PaySeveralState } from './usePaySeveral';

/**
 * Pay several's panel (approved mockup, design-shots-2026-12-14-pay-several): the NR balance and the
 * date paid, a small ledger that ends on the balance after posting, one status line, and the post
 * button. Beside the schedule on wide screens (2xl); below that it docks to the bottom of the screen
 * with the essentials only, so the button stays in reach while the rows scroll (mobile first, 48px).
 */
interface Props {
  state: PaySeveralState;
  /** Due date of the part-paid installment that stops the ticking, when there is one. */
  blockedDue: string | null;
  posting: boolean;
  /** Days after the due date with no late-payment penalty (getLoanSchedule penalty_grace_days). */
  graceDays: number;
  onPost: () => void;
}

const WARN = 'bg-[#FBEFD2] text-[#6B4C0E] dark:bg-[#3B3020] dark:text-[#E9BE60]';
/** "54 more installments that are not due yet"; on a schedule out of date order, "3 more installments, 2 of them not due yet". */
const moreNeeded = (count: number, notDue: number) => {
  const more = count === 1 ? '1 more installment' : `${count} more installments`;
  if (notDue < count) return `${more}, ${notDue} of them not due yet`;
  return `${more} that ${count === 1 ? 'is' : 'are'} not due yet`;
};
const includeLabel = (count: number, notDue: number) => (
  notDue < count ? `Include ${count} more, ${notDue} not yet due` : `Include ${count} not yet due`
);

/**
 * The typed or pasted NR balance with commas as you type, as ATM Collections' amount boxes do
 * (typedAmount; Raf, 2026-12-15). The cursor stays after the same digit, so fixing a digit in the
 * middle does not throw it to the end.
 */
function withCommasKeepCaret(input: HTMLInputElement): string {
  const next = typedAmount(input.value);
  const kept = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/[^\d.]/g, '').length;
  requestAnimationFrame(() => {
    let at = 0;
    for (let seen = 0; at < next.length && seen < kept; at++) if (/[\d.]/.test(next[at])) seen++;
    if (document.activeElement === input) input.setSelectionRange(at, at);
  });
  return next;
}

/**
 * How the not-due line opens: why fewer are ticked than the balance asks for. Nothing, once staff
 * have ticked past the due ones themselves (ticking did not stop there).
 */
const stoppedAt = (ticked: number, due: number) => {
  if (ticked > due) return '';
  return ticked === 0 ? 'Nothing is ticked, the next installment is not due yet: ' : 'Ticking stopped, the next installment is not due yet: ';
};

/**
 * `onInclude` is the one place the screen ticks installments that are not due yet for staff: typing
 * the balance stops at the last one already due (Raf, 2026-12-16), and this button, which names how
 * many, is staff's own step past it. The same on a loan where nothing is due yet.
 */
const Verdict: React.FC<{ verdict: BalanceVerdict; lead: string; busy: boolean; onInclude: () => void }> = ({ verdict, lead, busy, onInclude }) => {
  const line = (tone: 'ok' | 'warn' | 'bad', text: React.ReactNode) => {
    const Icon = tone === 'ok' ? CheckCircle : AlertTriangle;
    const cls = tone === 'ok'
      ? 'bg-success/10 text-success dark:text-[#7FC79A]'
      : tone === 'warn' ? WARN : 'bg-danger/10 text-danger dark:text-[#F2988E]';
    return (
      <p role="status" className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-medium ${cls}`}>
        <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </p>
    );
  };
  switch (verdict.kind) {
    case 'match': return line('ok', <>Matches the NR file balance of <b className="tabular-nums">{peso(verdict.nrCents)}</b></>);
    case 'notDue': return (
      <div className="flex flex-col gap-2">
        {line('warn', <>
          {lead}<b className="tabular-nums">{peso(verdict.afterCents)}</b> left.
          {' '}The NR file balance needs <b>{moreNeeded(verdict.count, verdict.notDue)}</b>{' '}
          ({verdict.count === 1 ? 'due' : 'through'} {longDay(verdict.throughDue)}).
        </>)}
        <Button variant="secondary" onClick={onInclude} disabled={busy} className="w-full 2xl:w-auto 2xl:self-start">
          {includeLabel(verdict.count, verdict.notDue)}
        </Button>
      </div>
    );
    case 'above': return line('warn', <>Lands at <b className="tabular-nums">{peso(verdict.afterCents)}</b>. Post the other <b className="tabular-nums">{peso(verdict.leftCents)}</b> on the next installment with Proceed to Pay.</>);
    case 'below': return line('warn', <>That is <b className="tabular-nums">{peso(verdict.belowCents)}</b> below the NR file balance. Untick the newest ones until it matches.</>);
    case 'tooHigh': return line('bad', <>That is more than the balance now (<b className="tabular-nums">{peso(verdict.nowCents)}</b>). Check the NR file.</>);
    case 'invalid': return line('bad', 'Type the balance in pesos, for example 97500.00.');
    default: return null;
  }
};

const PaySeveralPanel: React.FC<Props> = ({ state, blockedDue, posting, graceDays, onPost }) => {
  const n = state.ticked.length;
  const plural = n === 1 ? 'payment' : 'payments';
  const canPost = n > 0 && !posting && state.dateOk;

  return (
    <section
      aria-labelledby="pay-several-title"
      className="rounded-t-2xl border-t-2 border-primary bg-white shadow-[0_-8px_24px_rgba(40,38,26,0.12)] sm:rounded-2xl sm:border sm:border-stroke 2xl:shadow-default dark:border-strokedark dark:bg-boxdark"
    >
      <div className="hidden border-b border-stroke px-6 py-4 2xl:block dark:border-strokedark">
        <h3 id="pay-several-title" className="font-display text-xl font-semibold text-black dark:text-white">Pay multiple installments</h3>
        <p className="mt-1 text-sm text-body dark:text-bodydark">
          Each ticked installment is posted in full, oldest first, as its own collection. Ticking a row ticks every older one too.
        </p>
      </div>
      <h3 className="sr-only 2xl:hidden">Pay multiple installments</h3>

      <div className="flex flex-col gap-3 px-4 py-3 sm:px-6 2xl:gap-4 2xl:py-5">
        <div className="grid grid-cols-[1.4fr_1fr] gap-2 sm:gap-4">
          <div>
            <label htmlFor="pay-several-nr" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-body dark:text-bodydark">
              <span className="2xl:hidden">NR balance</span>
              <span className="hidden 2xl:inline">Balance on the NR file</span>
            </label>
            <div className="flex h-12 items-center rounded-lg border border-field bg-white px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30 dark:border-field-dark dark:bg-form-input">
              <span className="mr-1 text-body dark:text-bodydark" aria-hidden="true">₱</span>
              <input
                id="pay-several-nr"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                aria-describedby="pay-several-help"
                className="w-full bg-transparent text-right text-base font-semibold tabular-nums text-black outline-none dark:text-white"
                value={state.nrText}
                onChange={(e) => state.typeBalance(withCommasKeepCaret(e.target))}
                onBlur={state.tidyBalance}
              />
            </div>
          </div>
          <PaySeveralDateField state={state} />
        </div>
        <p id="pay-several-help" className="hidden text-sm text-body 2xl:block dark:text-bodydark">
          Type the client&apos;s balance and the oldest installments are ticked for you, up to the last one already due. You can also tick rows yourself.
        </p>

        <PaySeveralDateNote state={state} graceDays={graceDays} />

        {blockedDue && (
          <p className="flex items-start gap-2 rounded-lg bg-whiten px-3 py-2 text-sm text-black dark:bg-meta-4 dark:text-white">
            <Info size={16} className="mt-0.5 shrink-0 text-primary dark:text-olive-300" aria-hidden="true" />
            <span>The installment due {longDay(blockedDue)} is part-paid. Finish it with Proceed to Pay first; the ones after it can be ticked then.</span>
          </p>
        )}

        <dl className="hidden text-sm tabular-nums 2xl:block">
          <div className="flex justify-between py-1"><dt className="text-body dark:text-bodydark">Balance now</dt><dd className="text-black dark:text-white">{peso(state.balanceNowCents).slice(1)}</dd></div>
          <div className="flex justify-between py-1"><dt className="text-body dark:text-bodydark">Paid by these <b className="text-black dark:text-white">{n}</b> installments</dt><dd className="text-black dark:text-white">− {peso(state.collectedCents).slice(1)}</dd></div>
          <div className="flex justify-between py-0.5 text-xs"><dt className="pl-3 text-body dark:text-bodydark">of which interest</dt><dd className="text-body dark:text-bodydark">{peso(state.interestCents).slice(1)}</dd></div>
          <div className="mt-2 flex justify-between border-t-4 border-double border-ink pt-2 text-base font-semibold dark:border-bodydark">
            <dt className="text-black dark:text-white">Balance after posting</dt><dd className="text-black dark:text-white">{peso(state.afterCents).slice(1)}</dd>
          </div>
        </dl>

        <Verdict verdict={state.verdict} lead={stoppedAt(n, state.dueN)} busy={posting} onInclude={state.includeNotDue} />

        {state.aheadFirstDue && (
          <p id="pay-several-ahead-note" role="status" className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-medium ${WARN}`}>
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              <b>{state.aheadSet.size} of the {n} ticked {state.aheadSet.size === 1 ? 'is' : 'are'} not due yet</b> (from {longDay(state.aheadFirstDue)}).
              {' '}Posting records {state.aheadSet.size === 1 ? 'it' : 'them'} as paid ahead.
            </span>
          </p>
        )}

        <ul className="hidden list-disc space-y-1 pl-5 text-sm text-body 2xl:block dark:text-bodydark">
          <li>Makes <b className="text-black dark:text-white">{n}</b> Cash Receipts {n === 1 ? 'entry' : 'entries'}, each dated {state.dateOk ? longDay(state.datePaid) : '…'}.</li>
          <li>Part-paid installments stay on Proceed to Pay.</li>
        </ul>
      </div>

      <div className="flex gap-2 border-t border-stroke px-4 py-3 sm:px-6 dark:border-strokedark">
        <Button variant="secondary" onClick={state.close} disabled={posting} className="flex-1 2xl:flex-none">Cancel</Button>
        <Button variant="primary" onClick={onPost} disabled={!canPost} className="flex-[2] 2xl:ml-auto 2xl:flex-none">
          {posting ? <><RotateCw size={16} className="animate-spin" aria-hidden="true" /> Posting…</> : (
            <>
              Post {n} {plural}
              <span className="tabular-nums 2xl:hidden"> · {peso(state.collectedCents)}</span>
            </>
          )}
        </Button>
      </div>
    </section>
  );
};

export default PaySeveralPanel;
