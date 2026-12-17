// What the Process Payment and Other Payment forms share (Raf, 2026-12-16).
import { formatNumberComma } from '@/utils/helper';

/** A box the system fills, shown with thousands commas ("1245736.00" -> "1,245,736.00"); blank until there is a figure. */
export const shownFigure = (value: string | undefined): string => (value ? formatNumberComma(Number(value)) : '');

/**
 * After a payment posts, the next unpaid installment's Pay button takes the focus, so Enter opens
 * it. The schedule has already reloaded when the post succeeds (usePaymentPosting awaits it); two
 * frames let React draw it without the form.
 */
export const focusNextPayButton = (): void => {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelector<HTMLButtonElement>('[data-proceed-to-pay]:not(:disabled)')?.focus();
  }));
};

/** The name beside a box. A <label>, so a screen reader reads "Collection" rather than "0.00". */
export const rowLabel = 'block 2xl:w-2/5 px-2 py-1 sm:px-4 text-sm font-semibold text-black dark:text-white';

/** "Paid today" beside the collection date: the date starts empty (back-dated postings are common), today is one tap. */
export const paidTodayButton = 'min-h-12 shrink-0 whitespace-nowrap rounded-lg border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 md:min-h-11 dark:text-olive-300';
