import React from 'react';
import { AlertTriangle, Calendar, CheckCircle } from 'react-feather';
import { MIN_BUSINESS_DATE } from '@/constants/dateBounds';
import { manilaToday } from '@/utils/sourceTracker';
import { longDay } from '@/utils/scheduleRowState';
import { monthName } from '@/utils/paySeveral';
import type { PaySeveralState } from './usePaySeveral';

/**
 * Pay several's date (2026-12-14). It is the date the CLIENT paid, not the day it is keyed in: the
 * late-payment penalty goes by it (paid more than the grace days after the due date, from the rule's
 * start), and so does the month of the Cash Receipts entries. So it starts empty, with a Today
 * shortcut for money just received, and the line under it says what the date picked will do before
 * anything is posted: an advisory at the point of entry, as accounting tools do for back-dated entries.
 */
export const PaySeveralDateField: React.FC<{ state: PaySeveralState }> = ({ state }) => (
  <div>
    <label htmlFor="pay-several-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-body dark:text-bodydark">
      <span className="2xl:hidden">Client paid on</span>
      <span className="hidden 2xl:inline">Date the client paid</span>
    </label>
    <input
      id="pay-several-date"
      type="date"
      required
      aria-describedby="pay-several-date-note"
      aria-invalid={state.datePaid !== '' && !state.dateOk}
      // Same native gate as the payment forms (constants/dateBounds); catch-up payments are never forward-dated.
      min={MIN_BUSINESS_DATE}
      max={manilaToday()}
      value={state.datePaid}
      onChange={(e) => state.setDatePaid(e.target.value)}
      className={`h-12 w-full rounded-lg border bg-white px-2 text-center text-sm tabular-nums text-black focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:bg-form-input dark:text-white ${
        state.datePaid ? 'border-field dark:border-field-dark' : 'border-dashed border-accent'
      }`}
    />
  </div>
);


/** The one line under the date: pick a date, or what the date picked does to penalties and books. */
export const PaySeveralDateNote: React.FC<{ state: PaySeveralState; graceDays: number }> = ({ state, graceDays }) => {
  const box = 'flex items-start gap-2 rounded-lg px-3 py-2 text-sm';
  if (!state.datePaid) {
    return (
      <div id="pay-several-date-note" className={`${box} flex-wrap items-center justify-between bg-[#FFFBF0] text-black dark:bg-[#3B3020] dark:text-white`}>
        <span className="flex items-start gap-2">
          <Calendar size={16} className="mt-0.5 shrink-0 text-[#8A6312] dark:text-[#E9BE60]" aria-hidden="true" />
          <span>Pick the date the client paid. For an old balance, use the date on the NR file.</span>
        </span>
        <button
          type="button"
          onClick={state.pickToday}
          className="min-h-12 rounded-lg border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:min-h-10 dark:text-olive-300"
        >
          Paid today
        </button>
      </div>
    );
  }

  if (!state.dateOk) {
    // A typed year mid-way (0002-12-14) or a day after today: nothing to say about penalties yet.
    return (
      <p id="pay-several-date-note" role="status" className={`${box} bg-danger/10 text-danger dark:text-[#F2988E]`}>
        <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>Pick a date from {longDay(MIN_BUSINESS_DATE)} to today.</span>
      </p>
    );
  }

  const late = state.lateSet.size;
  const pastMonth = state.datePaid.slice(0, 7) < manilaToday().slice(0, 7);
  const books = pastMonth ? <> The entries go into <b>{monthName(state.datePaid)}</b>&apos;s books.</> : null;
  if (late > 0) {
    // Amber, the panel's warning tone (Raf, 2026-12-15): it does not block Post, so it must not read
    // as the red refusal above.
    return (
      <p id="pay-several-date-note" role="status" className={`${box} bg-[#FBEFD2] text-[#6B4C0E] dark:bg-[#3B3020] dark:text-[#E9BE60]`}>
        <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          <b>{late} of {state.ticked.length}</b> {late === 1 ? 'is' : 'are'} more than {graceDays} days late on {longDay(state.datePaid)}, so a
          late-payment penalty is added for {late === 1 ? 'it' : 'each'} at the last due. If the client paid on time, use the date on the NR file.{books}
        </span>
      </p>
    );
  }
  return (
    <p id="pay-several-date-note" role="status" className={`${box} bg-success/10 text-success dark:text-[#7FC79A]`}>
      <CheckCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>No late-payment penalty for {longDay(state.datePaid)}.{books}</span>
    </p>
  );
};
