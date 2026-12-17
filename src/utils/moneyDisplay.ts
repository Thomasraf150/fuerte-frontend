/**
 * The ONE way to show a peso amount: thousands commas, two decimals, rounded half up to the
 * centavo (a half goes away from zero, as App\Support\Money and BCMath do: 1.005 -> "1.01",
 * -0.005 -> "-0.01"). It works on the decimal digits, never on float arithmetic, so
 * 126,527,342.05 stays .05 (the old formatNumber cut it to .04).
 *
 * formatNumberComma, formatMoneyOrBlank, formatCurrency, formatNumber, amt and most local copies
 * (CDJ/GJ lists, Treasury Cash, Renewable Borrowers, Income Statement, Problem Accounts) are thin
 * wrappers over this one; new code calls it or one of those, never toLocaleString or toFixed. They differ only in what a missing value shows ("0.00", blank,
 * "-"), whether "₱" goes in front, and how a negative reads (minus sign or brackets).
 * regress/specs/display/display-helpers.spec.cts compares each wrapper with the helper it replaced.
 *
 * Display only. A figure that is sent or saved must not go through here (the commas).
 *
 * No imports, so the regress runner can load this file on its own.
 */
export interface MoneyDisplayOptions {
  /** Shown for null, undefined, '' and anything that is not a number. Default "0.00". */
  missing?: string;
  /** Shown instead of "0.00" when the amount rounds to zero (the paper list's "-"). */
  zero?: string;
  /** Goes before the digits, after a minus sign: "₱" gives "-₱1,234.50". */
  prefix?: string;
  /** The minus character for a negative. Default "-". */
  minus?: string;
  /** Brackets instead of a minus: 'negative' for negatives only, 'always' for every amount. */
  parens?: 'negative' | 'always';
  /**
   * How a string that is not a plain decimal is read (e.g. "1e3", "12abc"). Number by default;
   * formatMoneyOrBlank passes parseFloat, as it always has. A plain decimal is never parsed.
   */
  parse?: (text: string) => number;
}

/** "1234", "-1234.5", "0.004", "5.", ".5" with an optional sign. */
const PLAIN_DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** A finite number as plain decimal digits: "1e-7" -> "0.0000001", "1e+21" -> "1000...0". */
function numberToDecimal(n: number): string {
  const text = String(n);
  if (!text.includes('e')) return text;
  const [mantissa, exponent] = text.split('e');
  const negative = mantissa.startsWith('-');
  const [whole, fraction = ''] = mantissa.replace('-', '').split('.');
  const digits = whole + fraction;
  const point = whole.length + Number(exponent);
  let plain: string;
  if (point <= 0) plain = `0.${'0'.repeat(-point)}${digits}`;
  else if (point >= digits.length) plain = digits + '0'.repeat(point - digits.length);
  else plain = `${digits.slice(0, point)}.${digits.slice(point)}`;
  return negative ? `-${plain}` : plain;
}

/** The value as plain decimal digits, or null when there is no amount to show. */
function toDecimal(value: unknown, parse: (text: string) => number): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? numberToDecimal(value) : null;
  // A decimal.js Decimal (addAmounts, sumAmounts): its own exact digits.
  if (typeof value === 'object' && value !== null) return toDecimal(String(value), parse);
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '') return null;
  if (PLAIN_DECIMAL.test(text)) return text;
  const parsed = parse(text);
  return Number.isFinite(parsed) ? numberToDecimal(parsed) : null;
}

/** Adds one to a string of digits: "0999" -> "1000". */
function plusOne(digits: string): string {
  const out = digits.split('');
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] !== '9') {
      out[i] = String(Number(out[i]) + 1);
      return out.join('');
    }
    out[i] = '0';
  }
  return `1${out.join('')}`;
}

/** Plain decimal digits rounded half up to two places: { negative, whole: "1234", cents: "57" }. */
function roundToCentavo(decimal: string): { negative: boolean; whole: string; cents: string } {
  const negative = decimal.startsWith('-');
  const [rawWhole, rawFraction = ''] = decimal.replace(/^[+-]/, '').split('.');
  const fraction = (rawFraction + '000').slice(0, 3);
  let digits = (rawWhole || '0') + fraction.slice(0, 2);
  if (fraction[2] >= '5') digits = plusOne(digits);
  digits = digits.replace(/^0+(?=\d{3})/, '');
  const whole = digits.slice(0, -2);
  const cents = digits.slice(-2);
  // A minus on an amount that rounds to zero would print "-0.00".
  return { negative: negative && /[1-9]/.test(digits), whole, cents };
}

export function formatMoney(value: unknown, options: MoneyDisplayOptions = {}): string {
  const decimal = toDecimal(value, options.parse ?? Number);
  if (decimal === null) return options.missing ?? '0.00';
  const { negative, whole, cents } = roundToCentavo(decimal);
  if (options.zero !== undefined && !negative && /^0+$/.test(whole + cents)) return options.zero;
  const body = `${options.prefix ?? ''}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
  if (options.parens === 'always' || (negative && options.parens === 'negative')) return `(${body})`;
  return negative ? `${options.minus ?? '-'}${body}` : body;
}
