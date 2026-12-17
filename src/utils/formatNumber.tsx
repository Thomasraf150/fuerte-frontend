import { formatMoney } from './moneyDisplay';

/**
 * Money for display, "0.00" when missing (utils/moneyDisplay.ts).
 *
 * It used to add 10 decimals and cut to 2, which showed every amount from
 * ₱524,288 up one centavo low (126,527,342.05 as ".04"). It now rounds half up
 * like the rest of the app.
 */
export const formatNumber = (value: number): string => formatMoney(value);
