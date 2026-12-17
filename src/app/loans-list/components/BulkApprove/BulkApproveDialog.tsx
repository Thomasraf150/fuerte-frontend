import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'react-feather';
import Button from '@/components/Button';
import { BorrLoanRowData } from '@/utils/DataTypes';
import { formatDay } from '@/utils/formatDate';
import { useBulkLoanApproval, BulkApproveResult } from '@/hooks/useBulkLoanApproval';
import PatternPicker, { REF_DATE_ID } from './PatternPicker';
import { LoanPlan, PatternSettings, planFor, toYmd } from './schedulePlan';

/**
 * Approve the ticked loans with one pattern (audit 2026-12-16, item 16a): choose the pattern, check
 * every loan's first and last due date (from that loan's own term), then confirm. What the review
 * shows is the array that is sent; nothing is generated again between the two. All or nothing; a
 * refusal stays here, names the loan, and marks its row. Shaped on PaySeveralConfirm: a bottom
 * sheet on phones, Go back focused first, Escape and the backdrop go back, Tab stays inside, Web
 * Animations entrance (none under prefers-reduced-motion).
 */
interface Props {
  loans: BorrLoanRowData[];
  onCancel: () => void;
  onApproved: (result: BulkApproveResult) => void;
}

const borrowerOf = (loan: BorrLoanRowData) => (loan.borrower ? `${loan.borrower.lastname}, ${loan.borrower.firstname}` : '');
/** A loan gets its ref at release; until then it is "Loan 10813", as the list and the server name it. */
const nameOf = (loan: BorrLoanRowData) => (loan.loan_ref ? loan.loan_ref : `Loan ${loan.id}`);
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const BulkApproveDialog: React.FC<Props> = ({ loans, onCancel, onApproved }) => {
  const [settings, setSettings] = useState<PatternSettings>({ pattern: null, refDate: new Date(), days: [], weekday: null });
  const [refusal, setRefusal] = useState<BulkApproveResult | null>(null);
  const plan = useMemo(() => planFor(loans, settings), [loans, settings]);
  const { approve, approving } = useBulkLoanApproval();
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const n = loans.length;

  // The Approve button is disabled while sending and drops focus; a refusal takes it, so it is read
  // and Tab stays inside the dialog.
  useEffect(() => { if (refusal) alertRef.current?.focus(); }, [refusal]);
  const noun = n === 1 ? 'loan' : 'loans';

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    backRef.current?.focus();
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && panelRef.current?.animate) {
      panelRef.current.animate(
        [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
        { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
    return () => opener?.focus();
  }, []);

  const changeSettings = (next: PatternSettings) => { setRefusal(null); setSettings(next); };

  const confirm = async (sent: LoanPlan[]) => {
    setRefusal(null);
    const result = await approve(sent);
    if (result.success) onApproved(result);
    else setRefusal(result);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Escape in the reference date box or on a calendar day closes the calendar, not the dialog.
    const inPicker = (e.target as HTMLElement).id === REF_DATE_ID || !!(e.target as HTMLElement).closest('.react-datepicker');
    if (e.key === 'Escape' && !approving && !inPicker) { e.stopPropagation(); onCancel(); }
    if (e.key !== 'Tab') return;
    const stops = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (stops.length === 0) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    // grid-cols-1 (minmax(0,1fr)): the review table's no-wrap dates must not widen the sheet past a phone.
    <div className="fixed inset-0 z-[1000] grid grid-cols-1 place-items-end bg-ink/50 sm:place-items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !approving) onCancel(); }} onKeyDown={onKeyDown}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="bulk-approve-title" aria-describedby="bulk-approve-note"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl dark:bg-boxdark">
        <header className="border-b border-stroke px-5 pb-3 pt-5 sm:px-6 dark:border-strokedark">
          <h2 id="bulk-approve-title" className="font-display text-2xl font-semibold text-black dark:text-white">Approve {n} {noun}</h2>
          <p className="mt-1 text-sm text-body dark:text-bodydark">One payment pattern for all. Each loan&apos;s dates follow its own term.</p>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          <PatternPicker value={settings} onChange={changeSettings} disabled={approving} />
          <PlanReview plan={plan} loans={loans} failedId={refusal?.failed_loan_id ?? null} />
        </div>
        <footer className="border-t border-stroke px-5 pb-5 pt-3 sm:px-6 dark:border-strokedark">
          {refusal && (
            <p ref={alertRef} tabIndex={-1} role="alert" className="mb-3 flex gap-2 rounded-lg outline-none bg-[#F8E4E1] px-3 py-2 text-sm text-black dark:bg-[#3A2422] dark:text-white">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
              <span>{refusal.message}</span>
            </p>
          )}
          <p id="bulk-approve-note" className="mb-3 text-xs text-body dark:text-bodydark">
            Each loan gets the same checks as approving it on its own page. All or nothing: if one can&apos;t be approved, none are.
          </p>
          <div className="flex gap-2">
            <Button ref={backRef} variant="secondary" onClick={onCancel} disabled={approving} className="flex-1 sm:flex-none">Go back</Button>
            <Button variant="primary" disabled={!plan || approving} onClick={() => plan && confirm(plan)} className="flex-[2] sm:ml-auto sm:flex-none">
              {approving ? 'Approving…' : `Approve ${n} ${noun}`}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
};

interface ReviewProps { plan: LoanPlan[] | null; loans: BorrLoanRowData[]; failedId: number | null }

/** Every ticked loan with its payments and first / last due date, as they will be saved. */
const PlanReview: React.FC<ReviewProps> = ({ plan, loans, failedId }) => {
  if (!plan) {
    return <p className="rounded-lg bg-whiten px-3 py-3 text-sm text-body dark:bg-meta-4 dark:text-bodydark">Pick a pattern and its day to see each loan&apos;s dates.</p>;
  }
  return (
    <section aria-labelledby="bulk-review-title">
      <h3 id="bulk-review-title" className="mb-2 text-sm font-semibold text-black dark:text-white">Check each loan ({loans.length})</h3>
      <div className="overflow-x-auto rounded-lg border border-stroke dark:border-strokedark">
        <table className="w-full text-sm">
          <thead className="bg-whiten text-left text-xs uppercase tracking-wide text-body dark:bg-meta-4 dark:text-bodydark">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Loan</th>
              <th scope="col" className="hidden px-3 py-2 text-right font-semibold sm:table-cell">Payments</th>
              <th scope="col" className="px-3 py-2 font-semibold">First due</th>
              <th scope="col" className="px-3 py-2 font-semibold">Last due</th>
            </tr>
          </thead>
          <tbody>
            {plan.map(({ loan, dates }) => {
              const failed = failedId !== null && Number(loan.id) === failedId;
              return (
                <tr key={loan.id} className={`border-t border-stroke dark:border-strokedark ${failed ? 'bg-[#F8E4E1] dark:bg-[#3A2422]' : ''}`}>
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <span className="block font-semibold text-black dark:text-white">{nameOf(loan)}{failed ? ' · stopped here' : ''}</span>
                    <span className="block text-xs uppercase text-body dark:text-bodydark">{borrowerOf(loan)}</span>
                    {/* Phones fold the Payments column in here. */}
                    <span className="block text-xs tabular-nums text-body sm:hidden dark:text-bodydark">{dates.length} {dates.length === 1 ? 'payment' : 'payments'}</span>
                  </th>
                  <td className="hidden px-3 py-2 text-right tabular-nums text-black sm:table-cell dark:text-white">{dates.length}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-black dark:text-white">{formatDay(toYmd(dates[0] ?? ''))}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-black dark:text-white">{formatDay(toYmd(dates[dates.length - 1] ?? ''))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default BulkApproveDialog;
