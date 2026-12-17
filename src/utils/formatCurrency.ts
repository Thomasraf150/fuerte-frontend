import { formatMoney } from './moneyDisplay';

/**
 * Format a number or string as Philippine Peso currency with thousand separators
 *
 * @param value - The numeric value to format (number or string)
 * @returns Formatted currency string (e.g., "₱1,234,567.89")
 *
 * @example
 * formatCurrency(1234567.89) // "₱1,234,567.89"
 * formatCurrency("1234567.89") // "₱1,234,567.89"
 * formatCurrency(0) // "₱0.00"
 */
export function formatCurrency(value: number | string | null | undefined): string {
  // utils/moneyDisplay.ts; a negative reads "-₱1,234.50" (the sign before the peso sign).
  return formatMoney(value, { missing: '₱0.00', prefix: '₱' });
}
