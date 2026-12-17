import React, { useEffect, useMemo, useState } from 'react';
import { manilaToday } from '@/utils/sourceTracker';
import { scheduleRowViews } from '@/utils/scheduleRowState';
import { ROW_MARKER, ScheduleRowStatus, ScheduleSummary } from './ScheduleRowStatus';
import { BorrLoanRowData, CollectionFormValues, OtherCollectionFormValues } from '@/utils/DataTypes';
import { formatNumber } from '@/utils/formatNumber';
import { addAmounts } from '@/utils/financial';
import { formatDate } from '@/utils/formatDate';
import { loanStatus, formatNumberComma } from '@/utils/helper';
import { CreditCard, RefreshCcw, Save, RotateCw, CheckSquare } from 'react-feather';
import { longDay, peso } from '@/utils/scheduleRowState';
import { StatusBadge } from '@/components/StatusBadge';
import { usePaySeveral } from './PaySeveral/usePaySeveral';
import PaySeveralPanel from './PaySeveral/PaySeveralPanel';
import PaySeveralConfirm from './PaySeveral/PaySeveralConfirm';
import { useReverseSeveral } from './ReverseSeveral/useReverseSeveral';
import ReverseSeveralPanel from './ReverseSeveral/ReverseSeveralPanel';
import ReverseSeveralConfirm from './ReverseSeveral/ReverseSeveralConfirm';
import { BulkResultNote } from '@/components/BulkSelect';
import useLoans from '@/hooks/useLoans';
import PaymentCollectionForm from './Form/PaymentCollectionForm';
import OtherPaymentForm from './Form/OtherPaymentForm';
import usePaymentPosting from '@/hooks/usePaymentPosting';
import Button from '@/components/Button';
import { Card, CardHeader, CardBody } from '@/components/Card';
import { KeyValueColumns, KeyValueList, KeyValueRow } from '@/components/KeyValueList';
interface OMProps {
  loanSingleData: BorrLoanRowData | undefined;
  onSubmitCollectionPayment: (d: CollectionFormValues, l: string) => Promise<{ success: boolean; error?: string; data?: any }>;
  onSubmitOthCollectionPayment: (d: OtherCollectionFormValues, l: string) => Promise<{ success: boolean; error?: string; data?: any }>;
  fnReversePayment: (d: any, l: string) => Promise<{ success: boolean; error?: string; data?: any }>;
  paymentLoading: boolean;
  /** The summary card's title bar (CardHeader), supplied by PaymentScheduleForm. */
  header?: React.ReactNode;
  /** Pay several (2026-12-14): post the ticked installments, oldest first, all or nothing. */
  onPostSeveral?: (loanId: string, scheduleIds: string[], date: string, payAhead?: boolean) => Promise<{ success: boolean; error?: string; data?: any }>;
  /** Reverse several (2026-12-16): reverse the ticked installments with one reason, all or nothing. */
  onReverseSeveral?: (loanId: string, scheduleIds: string[], reason: string) => Promise<{ success: boolean; error?: string; data?: { message: string; reversed: number } }>;
}

/** A ticked row under Pay several: olive tint and bar, the same shape as the overdue / next-due markers. */
const TICKED_MARKER = 'bg-primary/5 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary';
/** A ticked row under Reverse several: the same shape in the danger colour (its badge says what comes back). */
const REVERSE_MARKER = 'bg-danger/5 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-danger';

const LoanDetails: React.FC<OMProps> = ({ header, loanSingleData, onSubmitCollectionPayment, onSubmitOthCollectionPayment, fnReversePayment, paymentLoading, onPostSeveral, onReverseSeveral }) => {

  const [selectedMoSched, setSelectedMoSched] = useState<BorrLoanRowData>();
  const [selectedMoSchedOthPay, setSelectedMoSchedOthPay] = useState<BorrLoanRowData>();
  const [selectedUdiSched, setSelectedUdiSched] = useState<BorrLoanRowData>();
  const rowViews = useMemo(() => scheduleRowViews(loanSingleData?.loan_schedules, manilaToday()), [loanSingleData]);
  // Each installment's UDI schedule, matched by due date (2026-11-21). Matching by position went
  // wrong on a loan with more installments than UDI schedules: every later installment sent the
  // next date's UDI, and the server now refuses a full payment that names another date's UDI.
  // Installments sharing a due date take that date's UDI schedules in order; a date with a single
  // UDI schedule serves every installment on it.
  const udiByInstallment = useMemo(() => {
    const udis = loanSingleData?.loan_udi_schedules ?? [];
    const taken: Record<string, number> = {};
    return (loanSingleData?.loan_schedules ?? []).map((schedule) => {
      const day = String(schedule?.due_date ?? '').slice(0, 10);
      const sameDay = udis.filter((udi) => String(udi?.due_date ?? '').slice(0, 10) === day);
      const nth = taken[day] ?? 0;
      taken[day] = nth + 1;
      return sameDay[nth] ?? sameDay[0];
    });
  }, [loanSingleData]);

  // PARKED: this sum is missing a `+` before loan_details[5] and [6], so those two lines are
  // statements of their own and never reach the total (it shows 1,200 less than the loan page).
  // Left as is on purpose until Rafael decides; do not add the `+` here without his say.
  const totalDeduction = addAmounts(
    loanSingleData?.loan_details?.[2]?.credit ?? 0,
    loanSingleData?.loan_details?.[3]?.credit ?? 0,
    loanSingleData?.loan_details?.[4]?.credit ?? 0,
  ).toNumber();

  // A paid installment's penalty charged at the last due (option B, 2026-11-23) is collected through
  // Process Payment as Collection X + Penalty X: the installment stays paid and X books penalty income.
  const [prefillPenalty, setPrefillPenalty] = useState<string>();

  const handleProceedToPay = (amortData: any, udiData: any) => {
    setPrefillPenalty(undefined);
    setSelectedMoSchedOthPay(undefined);
    setSelectedMoSched(amortData);
    setSelectedUdiSched(udiData);
  }

  const handleCollectPenalty = (amortData: any, udiData: any, penalty: string) => {
    setPrefillPenalty(penalty);
    setSelectedMoSchedOthPay(undefined);
    setSelectedMoSched(amortData);
    setSelectedUdiSched(udiData);
  }
  
  const handleProceedToOtherPay = (amortData: any, udiData: any) => {
    setSelectedMoSched(undefined);
    setSelectedMoSchedOthPay(amortData);
    setSelectedUdiSched(udiData);
  }

  // Pay several (Heidi, 2026-12-14; approved mockup design-shots-2026-12-14-pay-several).
  const penaltyRule = loanSingleData?.penalty_from
    ? { from: String(loanSingleData.penalty_from), graceDays: Number(loanSingleData.penalty_grace_days ?? 15) }
    : null;
  const pay = usePaySeveral(loanSingleData?.loan_schedules, rowViews, udiByInstallment, penaltyRule);
  const [confirming, setConfirming] = useState(false);
  const tickableRows = useMemo(() => new Set(pay.indexes), [pay.indexes]);
  const canPaySeveral = Boolean(onPostSeveral) && String(loanSingleData?.is_closed ?? '0') !== '1'
    && (pay.indexes.length > 0 || pay.blockedAt !== null);
  const dueOf = (i: number | null | undefined) => (i == null ? '' : String(loanSingleData?.loan_schedules?.[i]?.due_date ?? '').slice(0, 10));
  const shortDay = (ymd: string) => (ymd ? longDay(ymd).replace(/, \d{4}$/, '') : '');

  // Reverse several (2026-12-16): the destructive twin of Pay multiple. One mode at a time.
  const rev = useReverseSeveral(loanSingleData?.loan_schedules, rowViews);
  const [reviewingReverse, setReviewingReverse] = useState(false);
  const [reverseNote, setReverseNote] = useState<string | null>(null);
  // Two or more posted installments: with one, its own Reverse button is the whole job.
  const canReverseSeveral = Boolean(onReverseSeveral) && rev.indexes.length > 1;

  const startPaySeveral = () => {
    setSelectedMoSched(undefined);
    setSelectedMoSchedOthPay(undefined);
    rev.close();
    setReverseNote(null);
    pay.open();
  };

  const startReverseSeveral = () => {
    setSelectedMoSched(undefined);
    setSelectedMoSchedOthPay(undefined);
    pay.close();
    setReverseNote(null);
    rev.open();
  };

  /** The server's refusal (the dialog shows it and keeps the ticks), or null once reversed. */
  const confirmReverseSeveral = async (reason: string): Promise<string | null> => {
    if (!onReverseSeveral || !loanSingleData) return 'Nothing to reverse.';
    const result = await onReverseSeveral(String(loanSingleData.id), rev.lines.map((l) => l.id), reason);
    if (!result.success) return result.error ?? 'The payments could not be reversed.';
    setReviewingReverse(false);
    rev.close();
    // The schedule was fetched again before this returns: the summary above already reads the new figures.
    setReverseNote(`${result.data?.message ?? 'Reversed.'} Each is logged with your reason in Approvals → All decisions.`);
    return null;
  };

  const confirmPaySeveral = async () => {
    if (!onPostSeveral || !loanSingleData) return;
    const ids = pay.ticked.map((i) => String(loanSingleData.loan_schedules[i].id));
    const result = await onPostSeveral(String(loanSingleData.id), ids, pay.datePaid, pay.payAhead);
    setConfirming(false);
    if (result.success) pay.close();
  };

  const handleReversePayment = async (row: any) => {
    const result = await fnReversePayment(row, String(loanSingleData?.id));

    // The hook already handles success/error notifications and data refetch
    // No additional form closing needed here since this isn't a modal form
  }

  useEffect(() => {
  }, [])

  return (
    <div className="grid grid-cols-1 gap-4">
      <Card>
        {header}
        <CardBody>
      <KeyValueColumns>
        <KeyValueList>
          <KeyValueRow label="Borrower" valueClass="uppercase">{loanSingleData?.borrower?.lastname + ', ' + loanSingleData?.borrower?.firstname}</KeyValueRow>
          <KeyValueRow label="PN Amount">{ formatNumber(Number(loanSingleData?.pn_amount)) }</KeyValueRow>
          <KeyValueRow label="Status">{ loanStatus(loanSingleData?.status) }</KeyValueRow>
          <KeyValueRow label="Monthly">{formatNumber(Number(loanSingleData?.monthly))}</KeyValueRow>
          <KeyValueRow label="Loan Ref #:">{loanSingleData?.loan_ref}</KeyValueRow>
        </KeyValueList>
        <KeyValueList>
          <KeyValueRow label="Term">{loanSingleData?.term} Mo/s.</KeyValueRow>
          <KeyValueRow label="Total Deduction">{formatNumber(totalDeduction)}</KeyValueRow>
          <KeyValueRow label="Total Interest">{formatNumber(Number(loanSingleData?.loan_details?.[2]?.credit))}</KeyValueRow>
          <KeyValueRow label="Loan Proceeds" total>{formatNumber(Number(loanSingleData?.loan_proceeds))}</KeyValueRow>
        </KeyValueList>
        <KeyValueList>
          <KeyValueRow label="Transaction Date">{formatDate(String(loanSingleData?.created_at))}</KeyValueRow>
        </KeyValueList>
      </KeyValueColumns>
        </CardBody>
      </Card>

        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          {/* First Column - Payment Schedule */}
          <div>
            {reverseNote && <BulkResultNote line={reverseNote} failures={[]} onDismiss={() => setReverseNote(null)} />}
            <Card>
              <CardHeader
                as="h4"
                title={<><span className="font-semibold">Loan Ref:</span> {loanSingleData?.loan_ref}</>}
                actions={(canPaySeveral && !rev.on) || (canReverseSeveral && !pay.on) ? (
                  <>
                    {pay.on && (
                      <span className="text-sm tabular-nums text-body dark:text-bodydark" aria-live="polite">
                        <b className="text-primary dark:text-olive-300">{pay.ticked.length}</b> ticked
                      </span>
                    )}
                    {rev.on && (
                      <span className="text-sm tabular-nums text-body dark:text-bodydark" aria-live="polite">
                        <b className="text-danger">{rev.count}</b> ticked
                      </span>
                    )}
                    {canPaySeveral && !rev.on && (
                    <Button
                      variant={pay.on ? 'primary' : 'secondary'}
                      aria-pressed={pay.on}
                      onClick={pay.on ? pay.close : startPaySeveral}
                      disabled={paymentLoading}
                    >
                      <CheckSquare size={16} aria-hidden="true" />
                      Pay multiple
                    </Button>
                    )}
                    {/* Kept apart from Pay multiple's olive: danger outline, and only one mode at a time. */}
                    {canReverseSeveral && !pay.on && (
                      <Button
                        variant="danger"
                        aria-pressed={rev.on}
                        onClick={rev.on ? rev.close : startReverseSeveral}
                        disabled={paymentLoading}
                        className={rev.on ? '!bg-danger !text-white' : ''}
                      >
                        <RefreshCcw size={16} aria-hidden="true" />
                        Reverse several
                      </Button>
                    )}
                  </>
                ) : undefined}
              />
              <ScheduleSummary views={rowViews} rows={loanSingleData?.loan_schedules} />

              <div className="grid grid-cols-2 sm:grid-cols-[minmax(100px,auto)_minmax(100px,auto)_minmax(80px,auto)_1fr] gap-2 sm:gap-4 border-t border-stroke px-2 sm:px-4 py-2 dark:border-strokedark md:px-6">
                <div className="flex items-center">
                  <p className="text-xs sm:text-sm font-semibold">Due Date</p>
                </div>
                <div className="hidden sm:flex items-center justify-end">
                  <p className="text-xs sm:text-sm font-semibold">Amortization</p>
                </div>
                <div className="flex items-center justify-end">
                  <p className="text-xs sm:text-sm font-semibold">Interest</p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-xs sm:text-sm font-semibold">Actions</p>
                </div>
              </div>

              {loanSingleData?.loan_schedules?.map((item, i) => {
                const view = rowViews[i];
                const paid = view?.state === 'paid';
                const carried = Number(item?.carried_penalty ?? 0) > 0 ? String(item?.carried_penalty) : null;
                const ticked = pay.on && pay.tickedSet.has(i);
                const toReverse = rev.on && rev.tickedSet.has(i);
                return (
                <React.Fragment key={i}>
                <div
                  className={`relative grid grid-cols-2 sm:grid-cols-[minmax(100px,auto)_minmax(100px,auto)_minmax(80px,auto)_1fr] gap-2 sm:gap-4 border-t border-stroke px-2 sm:px-4 py-2 dark:border-strokedark md:px-6 ${ticked ? TICKED_MARKER : toReverse ? REVERSE_MARKER : ROW_MARKER[view?.state ?? 'upcoming']}`}
                >
                  <div className="flex items-center gap-1">
                  {pay.on && (
                    tickableRows.has(i) ? (
                      <label className="-my-2 -ml-2 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center sm:-ml-3 lg:h-10 lg:w-10">
                        <input
                          type="checkbox"
                          className="h-5 w-5 cursor-pointer accent-primary"
                          checked={pay.tickedSet.has(i)}
                          onChange={(e) => pay.toggleRow(i, e.target.checked)}
                          disabled={paymentLoading}
                          aria-label={`Pay the installment due ${longDay(dueOf(i))}${dueOf(i) > pay.today ? ', not due yet' : ''}`}
                        />
                      </label>
                    ) : <span className="-ml-2 w-12 shrink-0 sm:-ml-3 lg:w-10" aria-hidden="true" />
                  )}
                  {/* Reverse several: a box exactly where the row's own Reverse button would be. */}
                  {rev.on && (
                    view?.hasPayments ? (
                      <label className="-my-2 -ml-2 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center sm:-ml-3 lg:h-10 lg:w-10">
                        <input
                          type="checkbox"
                          className="h-5 w-5 cursor-pointer accent-danger"
                          checked={rev.tickedSet.has(i)}
                          onChange={() => rev.toggleRow(i)}
                          disabled={paymentLoading}
                          aria-label={`Reverse the payment on the installment due ${longDay(dueOf(i))}`}
                        />
                      </label>
                    ) : <span className="-ml-2 w-12 shrink-0 sm:-ml-3 lg:w-10" aria-hidden="true" />
                  )}
                  <div className="flex flex-col justify-center gap-1">
                    <p className={`text-xs sm:text-sm tabular-nums ${paid ? 'text-body dark:text-bodydark' : 'text-black dark:text-white'}`}>{item?.due_date}</p>
                    {ticked
                      ? pay.aheadSet.has(i)
                        ? <StatusBadge tone="pending">Not yet due</StatusBadge>
                      : pay.lateSet.has(i)
                        ? <StatusBadge tone="danger">Late · penalty</StatusBadge>
                        : <StatusBadge tone="approved">{pay.dateOk ? `Will post · ${shortDay(pay.datePaid)}` : 'Will post'}</StatusBadge>
                      : toReverse
                        ? <StatusBadge tone="danger">Will reverse · {peso(view?.paidCents ?? 0)}</StatusBadge>
                        : view && <ScheduleRowStatus view={view} />}
                    {carried && (
                      <p className="text-xs font-medium text-[#8A5A00] dark:text-warning tabular-nums">
                        Penalty due ₱{formatNumberComma(Number(carried))}
                        <span className="font-normal text-body dark:text-bodydark"> · charged at last due</span>
                      </p>
                    )}
                  </div>
                  </div>
                  <div className="hidden sm:flex items-center justify-end">
                    {/* What is still due, as the server sends it: 0.00 once paid -- the zero staff check after
                        posting (2026-10-14). What was paid is on the badge's line. */}
                    <p className={`text-xs sm:text-sm tabular-nums ${paid ? 'text-body dark:text-bodydark' : 'text-black dark:text-white'}`}>
                      {formatNumberComma(Number(item?.amount))}
                    </p>
                  </div>
                  <div className="flex items-center justify-end">
                    <p className={`text-xs sm:text-sm tabular-nums ${paid ? 'text-body dark:text-bodydark' : 'text-black dark:text-white'}`}>
                      {formatNumberComma(Number(udiByInstallment[i]?.amount ?? 0))}
                    </p>
                  </div>

                  {/* Button Group. Under Pay several the row's own actions step aside: one task at a time. */}
                  {pay.on ? (
                    <div className="hidden items-center justify-end text-sm text-primary sm:flex dark:text-olive-300">
                      {ticked ? 'Paid in full' : ''}
                    </div>
                  ) : rev.on ? (
                    <div className="hidden items-center justify-end text-sm text-danger sm:flex">
                      {toReverse ? 'Whole payment' : ''}
                    </div>
                  ) : (
                  <div className="col-span-2 flex flex-wrap justify-end gap-2 sm:col-span-1">
                    <Button
                      variant="secondary"
                      className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-3 text-xs sm:text-sm"
                      onClick={() => handleProceedToOtherPay(item, udiByInstallment[i])}
                    >
                      <CreditCard size={15} />
                      <span className="hidden md:inline">Other Payments</span>
                      <span className="md:hidden">Other</span>
                    </Button>

                    {/* A paid row says so in its badge; the disabled "Paid" button is gone. */}
                    {!paid && (
                      <Button
                        variant="secondary"
                        className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-3 text-xs sm:text-sm"
                        onClick={() => handleProceedToPay(item, udiByInstallment[i])}
                        // After a posting, the oldest one of these takes the focus (Form/formShared.ts).
                        data-proceed-to-pay
                      >
                        <CreditCard size={15} />
                        <span className="hidden lg:inline">Proceed to Pay</span>
                        <span className="lg:hidden">Pay</span>
                      </Button>
                    )}

                    {paid && carried && (
                      <Button
                        variant="secondary"
                        className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-3 text-xs sm:text-sm border-warning text-[#8A5A00] dark:text-warning"
                        aria-label={`Collect the ₱${formatNumberComma(Number(carried))} penalty on the installment due ${item?.due_date}`}
                        onClick={() => handleCollectPenalty(item, udiByInstallment[i], carried)}
                      >
                        <CreditCard size={15} />
                        <span className="hidden lg:inline">Collect penalty</span>
                        <span className="lg:hidden">Penalty</span>
                      </Button>
                    )}

                    {/* Reverse only where there is a payment to reverse. */}
                    {view?.hasPayments && (
                    <Button
                      variant="danger"
                      className="flex-1 sm:flex-none whitespace-nowrap px-2 sm:px-3 text-xs sm:text-sm"
                      onClick={() => handleReversePayment(item)}
                      disabled={paymentLoading}
                    >
                      {paymentLoading ? (
                        <>
                          <RotateCw size={15} className="animate-spin" />
                          <span className="hidden sm:inline">Reversing...</span>
                          <span className="sm:hidden">...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCcw size={15} />
                          Reverse
                        </>
                      )}
                    </Button>
                    )}
                  </div>
                  )}
                </div>
                {/* Where the ticked installments end: the balance the loan is left with. */}
                {pay.on && i === pay.lastTickedIndex && (
                  <div
                    role="note"
                    className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 border-t-2 border-dashed border-accent bg-[#FFFBF0] px-2 py-1.5 text-xs sm:px-4 md:px-6 dark:bg-[#3B3020]"
                  >
                    <span className="font-bold tracking-[0.18em] text-[#8A6312] dark:text-[#E9BE60]">{pay.verdict.kind === 'none' ? 'AFTER POSTING' : 'NR BALANCE'}</span>
                    <span className="font-semibold tabular-nums text-black dark:text-white">Balance after posting {peso(pay.afterCents)}</span>
                  </div>
                )}
                </React.Fragment>
                );
              })}
            </Card>
          </div>

        {/* Second Column - Pay several, or a payment form */}
        {pay.on && (
          <div className="sticky bottom-0 z-30 2xl:bottom-auto 2xl:top-4 2xl:self-start">
            <PaySeveralPanel
              state={pay}
              blockedDue={pay.blockedAt !== null ? dueOf(pay.blockedAt) : null}
              posting={paymentLoading}
              graceDays={penaltyRule?.graceDays ?? 15}
              onPost={() => setConfirming(true)}
            />
          </div>
        )}
        {confirming && pay.ticked.length > 0 && (
          <PaySeveralConfirm
            count={pay.ticked.length}
            firstDue={dueOf(pay.ticked[0])}
            lastDue={dueOf(pay.lastTickedIndex)}
            datePaid={pay.datePaid}
            collectedCents={pay.collectedCents}
            interestCents={pay.interestCents}
            afterCents={pay.afterCents}
            lateCount={pay.lateSet.size}
            aheadCount={pay.aheadSet.size}
            aheadFirstDue={pay.aheadFirstDue}
            borrower={`${loanSingleData?.borrower?.lastname ?? ''}, ${loanSingleData?.borrower?.firstname ?? ''}`}
            loanRef={String(loanSingleData?.loan_ref ?? '')}
            posting={paymentLoading}
            onConfirm={confirmPaySeveral}
            onCancel={() => setConfirming(false)}
          />
        )}
        {rev.on && (
          <div className="sticky bottom-0 z-30 2xl:bottom-auto 2xl:top-4 2xl:self-start">
            <ReverseSeveralPanel state={rev} busy={paymentLoading} onReview={() => setReviewingReverse(true)} />
          </div>
        )}
        {reviewingReverse && rev.count > 0 && (
          <ReverseSeveralConfirm
            lines={rev.lines}
            paidCents={rev.paidCents}
            interestCents={rev.interestCents}
            afterCents={rev.afterCents}
            borrower={`${loanSingleData?.borrower?.lastname ?? ''}, ${loanSingleData?.borrower?.firstname ?? ''}`}
            loanRef={String(loanSingleData?.loan_ref ?? '')}
            busy={paymentLoading}
            onConfirm={confirmReverseSeveral}
            onCancel={() => setReviewingReverse(false)}
          />
        )}
        {!pay.on && !rev.on && (selectedMoSched || selectedMoSchedOthPay) && (
        <div>
          {selectedMoSched && (
            <div className={`${selectedMoSched ? 'fade-in' : 'fade-out'}`}>
              {/* key: a fresh form per installment, so no box or computed Interest carries over
                  from the row clicked before (the Interest box is read-only). */}
              <PaymentCollectionForm key={`${selectedMoSched?.id}-${prefillPenalty ?? ''}`} prefillPenalty={prefillPenalty} selectedMoSched={selectedMoSched} setSelectedMoSched={setSelectedMoSched} selectedUdiSched={selectedUdiSched} onSubmitCollectionPayment={onSubmitCollectionPayment} paymentLoading={paymentLoading}/>
            </div>
          )}
          {selectedMoSchedOthPay && (
            <div className={`${selectedMoSchedOthPay ? 'fade-in' : 'fade-out'}`}>
              <OtherPaymentForm key={selectedMoSchedOthPay?.id} selectedMoSchedOthPay={selectedMoSchedOthPay} setSelectedMoSchedOthPay={setSelectedMoSchedOthPay} selectedUdiSched={selectedUdiSched} onSubmitOthCollectionPayment={onSubmitOthCollectionPayment} paymentLoading={paymentLoading}/>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

export default LoanDetails;