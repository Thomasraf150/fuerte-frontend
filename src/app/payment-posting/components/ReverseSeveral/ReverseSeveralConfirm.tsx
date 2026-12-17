import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle } from 'react-feather';
import Button from '@/components/Button';
import { longDay, peso } from '@/utils/scheduleRowState';
import type { ReverseLine } from './useReverseSeveral';

/**
 * The review before Reverse several (2026-12-16). A reversal cannot be undone here (the way back is
 * posting again), so this is a confirmation, not an undo (NN/g, "Confirmation dialogs": confirm what
 * cannot be undone, and keep it rare). It shows what will happen in a summary (MoJ "Confirm an
 * action": the details in a list): every installment with its due date, the day it was posted, the
 * amount it settled and its interest, the total, and the balance after. One reason (required, as a
 * Stripe bulk refund asks one), and one button that names the count ("Reverse 3 payments", never a
 * bare "Confirm"). Opens on Go back so a habitual Enter does nothing; Escape and the backdrop go back
 * (this layer only), Tab stays inside. A refusal stays here, takes the focus, marks the installment
 * it names, and keeps the ticks. Web Animations entrance, none under prefers-reduced-motion.
 */
interface Props {
  lines: ReverseLine[];
  paidCents: number;
  interestCents: number;
  afterCents: number;
  borrower: string;
  loanRef: string;
  busy: boolean;
  /** Resolves with the server's refusal, or null once reversed. */
  onConfirm: (reason: string) => Promise<string | null>;
  onCancel: () => void;
}

const FOCUSABLE = 'button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const REASON_MIN = 3;
const REASON_MAX = 1000;

const ReverseSeveralConfirm: React.FC<Props> = (p) => {
  const [reason, setReason] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const n = p.lines.length;
  const plural = n === 1 ? 'payment' : 'payments';
  const reasonOk = reason.trim().length >= REASON_MIN;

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

  // The confirm button is disabled while sending and drops focus; a refusal takes it, so it is read.
  useEffect(() => { if (refusal) alertRef.current?.focus(); }, [refusal]);

  const confirm = async () => {
    if (!reasonOk || p.busy) return;
    setRefusal(null);
    const refused = await p.onConfirm(reason.trim());
    if (refused) setRefusal(refused);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !p.busy) { e.stopPropagation(); p.onCancel(); }
    if (e.key !== 'Tab') return;
    const stops = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (stops.length === 0) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // The refusal names an installment by its due date (Y-m-d): mark that row.
  const refusedDue = refusal?.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null;

  return (
    // grid-cols-1 (minmax(0,1fr)): the table's no-wrap dates must not widen the sheet past a phone.
    <div
      className="fixed inset-0 z-[1000] grid grid-cols-1 place-items-end bg-ink/50 sm:place-items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !p.busy) p.onCancel(); }}
      onKeyDown={onKeyDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reverse-several-confirm-title"
        aria-describedby="reverse-several-confirm-note"
        className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-2xl border-t-4 border-danger bg-white shadow-2xl sm:rounded-2xl dark:bg-boxdark"
      >
        <header className="border-b border-stroke px-5 pb-3 pt-5 sm:px-6 dark:border-strokedark">
          <h2 id="reverse-several-confirm-title" className="font-display text-2xl font-semibold text-black dark:text-white">Reverse {n} {plural}?</h2>
          <p className="mt-1 text-sm uppercase text-body dark:text-bodydark">{p.borrower} · {p.loanRef}</p>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
          <table className="w-full text-sm">
            <caption className="sr-only">Installments to reverse</caption>
            <thead className="text-left text-xs uppercase tracking-wide text-body dark:text-bodydark">
              <tr className="border-b border-stroke dark:border-strokedark">
                <th scope="col" className="py-2 pr-2 font-semibold">Installment due</th>
                <th scope="col" className="py-2 pr-2 text-right font-semibold">Paid</th>
                <th scope="col" className="hidden py-2 text-right font-semibold sm:table-cell">Interest</th>
              </tr>
            </thead>
            <tbody>
              {p.lines.map((l) => {
                const refused = refusedDue === l.due;
                return (
                  <tr key={l.id} className={`border-b border-stroke dark:border-strokedark ${refused ? 'bg-danger/10' : ''}`}>
                    <th scope="row" className="py-2 pr-2 text-left font-normal">
                      <span className="block whitespace-nowrap font-semibold tabular-nums text-black dark:text-white">
                        {longDay(l.due)}{refused ? ' · stopped here' : ''}
                      </span>
                      <span className="block text-xs text-body dark:text-bodydark">
                        {l.postedOn ? `Posted ${longDay(l.postedOn)}` : 'Posted'}
                        {/* Phones fold the Interest column in here. */}
                        <span className="sm:hidden"> · interest {peso(l.interestCents).slice(1)}</span>
                      </span>
                    </th>
                    <td className="py-2 pr-2 text-right align-top tabular-nums text-black line-through decoration-danger decoration-2 dark:text-white">
                      {peso(l.paidCents).slice(1)}
                    </td>
                    <td className="hidden py-2 text-right align-top tabular-nums text-body sm:table-cell dark:text-bodydark">{peso(l.interestCents).slice(1)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="tabular-nums">
              <tr>
                <th scope="row" className="pt-2 pr-2 text-left font-semibold text-black dark:text-white">Back on the loan</th>
                <td className="pt-2 pr-2 text-right font-semibold text-danger">+ {peso(p.paidCents).slice(1)}</td>
                <td className="hidden pt-2 text-right text-body sm:table-cell dark:text-bodydark">{peso(p.interestCents).slice(1)}</td>
              </tr>
              <tr>
                <th scope="row" className="border-t-4 border-double border-ink pt-2 text-left text-base font-semibold text-black dark:border-bodydark dark:text-white">Balance after reversing</th>
                <td colSpan={2} className="border-t-4 border-double border-ink pt-2 text-right text-base font-semibold text-black dark:border-bodydark dark:text-white">{peso(p.afterCents)}</td>
              </tr>
            </tfoot>
          </table>

          <p id="reverse-several-confirm-note" className="flex gap-2 rounded-lg bg-danger/10 px-3 py-2 text-sm text-black dark:text-white">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
            <span>
              Their <b>{n} Cash Receipts {n === 1 ? 'entry is' : 'entries are'} removed</b> from the books. This cannot be undone here:
              a payment reversed by mistake is posted again with Proceed to Pay. If one can&apos;t be reversed, none are.
            </span>
          </p>

          <div>
            <label htmlFor="reverse-several-reason" className="mb-1 block text-sm font-semibold text-black dark:text-white">
              Reason for reversing <span className="font-normal text-body dark:text-bodydark">(required)</span>
            </label>
            <textarea
              id="reverse-several-reason"
              rows={2}
              maxLength={REASON_MAX}
              aria-describedby="reverse-several-reason-help"
              aria-invalid={reason.length > 0 && !reasonOk}
              className="w-full rounded-lg border border-field bg-white px-3 py-2 text-base text-black outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={p.busy}
            />
            <p id="reverse-several-reason-help" className="mt-1 text-xs text-body dark:text-bodydark">
              One reason for all {n}, logged with each in Approvals → All decisions. For example: posted to the wrong loan.
            </p>
          </div>
        </div>

        <footer className="border-t border-stroke px-5 pb-5 pt-3 sm:px-6 dark:border-strokedark">
          {refusal && (
            <p ref={alertRef} tabIndex={-1} role="alert" className="mb-3 flex gap-2 rounded-lg bg-[#F8E4E1] px-3 py-2 text-sm text-black outline-none dark:bg-[#3A2422] dark:text-white">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
              <span>{refusal}</span>
            </p>
          )}
          <div className="flex gap-2">
            <Button ref={backRef} variant="secondary" onClick={p.onCancel} disabled={p.busy} className="flex-1 sm:flex-none">Go back</Button>
            <Button
              variant="danger"
              onClick={confirm}
              disabled={!reasonOk || p.busy}
              className="flex-[2] !bg-danger !text-white hover:!bg-danger/90 sm:ml-auto sm:flex-none"
            >
              {p.busy ? 'Reversing…' : `Reverse ${n} ${plural}`}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ReverseSeveralConfirm;
