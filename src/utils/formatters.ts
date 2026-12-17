/**
 * Common formatting utilities
 */

import { formatDate as formatDisplayDate } from './formatDate';

export { formatCurrency } from './formatCurrency';

/**
 * "Nov 25, 2026"; "-" when missing, blank when not a date (it used to print
 * "Invalid Date": a bad date never throws, so its try/catch never fired).
 */
export function formatDate(dateString: string | null | undefined): string {
  return formatDisplayDate(dateString, 'date', '');
}

/**
 * Format date to YYYY-MM-DD for inputs
 */
export function formatDateForInput(dateString: string | Date | null | undefined): string {
  if (!dateString) return '';

  try {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    return '';
  }
}

/**
 * Format datetime to readable string
 */
export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return '-';

  try {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateString;
  }
}

/**
 * Format account number with proper separators
 */
export function formatAccountNumber(number: string | null | undefined): string {
  if (!number) return '-';
  return number;
}
