// What a peso box shows while someone types, and what it sends. Text only, never a float: the
// shown text minus its commas is exactly what the form gets, so the box and the posting agree.
// Used by the shared FormInput money boxes, Pay multiple, the ATM swipe and every hand-built money
// box. No imports on purpose: any page can take it without pulling in decimal.js.

/** A peso amount the user typed, cleaned to what the server accepts ("10,018" -> "10018"), or null. */
export function cleanAmount(input: string): string | null {
  const s = input.replace(/[,\s₱]/g, '');
  return /^\d{1,10}(\.\d{1,2})?$/.test(s) ? s : null;
}

/**
 * What the person typed, with thousands commas: "11488.5" -> "11,488.5". Anything but digits and
 * the first "." is dropped, and at most two centavo digits are kept.
 */
export function typedAmount(input: string): string {
  const [whole, ...rest] = input.replace(/[^\d.]/g, '').split('.');
  const grouped = whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return rest.length ? `${grouped}.${rest.join('').slice(0, 2)}` : grouped;
}

/** typedAmount, keeping one leading minus ("-488,838,769.33"): 177 accounts carry a negative balance. */
export const moneyTyped = (input: string): string => (/^\s*-/.test(input) ? '-' : '') + typedAmount(input);

/** The typed amount without its commas ("1,250,000.5" -> "1250000.5"): what the form receives. */
export const unCommaed = (shown: string): string => shown.replace(/,/g, '');

/**
 * Where the caret belongs after `raw` (caret at `caret`) was reformatted to `formatted`: after the
 * same digits, "." and "-" it followed. The part left of the caret is formatted on its own, so a
 * dropped letter or a capped third centavo digit does not count.
 */
export function caretAfterFormat(raw: string, caret: number, formatted: string, format: (s: string) => string = moneyTyped): number {
  const keep = format(raw.slice(0, caret)).replace(/[^\d.-]/g, '').length;
  let at = 0;
  for (let seen = 0; at < formatted.length && seen < keep; at++) if (/[\d.-]/.test(formatted[at])) seen++;
  return at;
}

/**
 * Put the caret at `at` once React has written the new text (or put the old text back, for a
 * refused key), before the next keystroke. A microtask, not requestAnimationFrame: a fast second
 * key could land before the next frame and go in at the wrong place.
 */
export function placeCaret(input: HTMLInputElement, at: number): void {
  queueMicrotask(() => {
    if (document.activeElement === input) input.setSelectionRange(at, at);
  });
}

/**
 * For a hand-built <input>: the typed amount with commas, the caret kept after the same digit.
 * A second "." just typed is refused, as FormInput refuses it: kept, it would merge the digits
 * ("2,010.50" with a "." after the 2 became "2.01").
 */
export function withCommasKeepCaret(input: HTMLInputElement, format: (s: string) => string = typedAmount): string {
  let raw = input.value;
  let caret = input.selectionStart ?? raw.length;
  if (raw[caret - 1] === '.' && raw.indexOf('.') !== raw.lastIndexOf('.')) {
    raw = raw.slice(0, caret - 1) + raw.slice(caret);
    caret -= 1;
  }
  const next = format(raw);
  placeCaret(input, caretAfterFormat(raw, caret, next, format));
  return next;
}

/** A typed amount shown with both centavo digits ("1,500" -> "1,500.00"); blank when it has no digit. */
export function withCentavos(shown: string): string {
  if (!/\d/.test(shown)) return '';
  const [whole, cents = ''] = shown.split('.');
  return `${/\d/.test(whole) ? whole : `${whole}0`}.${(cents + '00').slice(0, 2)}`;
}

/**
 * Backspace just after a comma, or Delete just before one, removes the digit beyond it: removing
 * the comma alone would only bring it back. For a money box's onKeyDown.
 */
export function skipComma(event: { key: string; currentTarget: HTMLInputElement }): void {
  const el = event.currentTarget;
  const at = el.selectionStart ?? 0;
  if (at !== el.selectionEnd) return;
  if (event.key === 'Backspace' && el.value[at - 1] === ',') el.setSelectionRange(at - 1, at - 1);
  if (event.key === 'Delete' && el.value[at] === ',') el.setSelectionRange(at + 1, at + 1);
}
