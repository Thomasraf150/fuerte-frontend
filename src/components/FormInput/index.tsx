import React, { FocusEvent, useState, useEffect } from 'react';
import { UseFormRegisterReturn } from 'react-hook-form';
import { AlertCircle, Icon } from 'react-feather';
import PesoSign from '@/components/PesoSign';
import { caretAfterFormat, moneyTyped, placeCaret, skipComma, unCommaed, withCentavos } from '@/utils/moneyInput';

interface Option {
  value: string | undefined;
  label: string;
  hidden?: boolean;
}

interface FormInputProps {
  label: string;
  id: string;
  type: 'text' | 'password' | 'email' | 'select' | 'checkbox' | 'file' | 'date';
  /**
   * No longer drawn (UI modernisation B, 2026-10-07): every field showed the same decorative icon
   * (a house on a name field), which guidance says adds noise without meaning. Kept optional so
   * the ~50 callers need no change. A money field (formatType="currency") shows "₱" as text instead.
   */
  icon?: Icon;
  register?: UseFormRegisterReturn;
  error?: string;
  options?: Option[];
  placeholder?: string;
  disabled?: boolean;
  defaultValue?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement> | React.ChangeEvent<HTMLSelectElement>) => void;
  className?: string;
  readOnly?: boolean;
  value?: string;
  maxLength?: number;
  /**
   * Forwarded to the native input. For type="date" these are a real gate:
   * the browser refuses to submit an out-of-range value BEFORE any network
   * call, which is the only thing that stops a native date input's
   * zero-padded partial year (0026-01-15) from ever leaving the page.
   * Deliberately NOT defaulted — a posting date and a date of birth do not
   * share bounds. See src/constants/dateBounds.ts.
   */
  min?: string;
  max?: string;
  formatType?: 'number' | 'contact' | 'currency' | 'none';
  /**
   * The phone keyboard for a money box. Default "decimal" (digits and "."). On many Android
   * keyboards that pad has no "-" key, so a box that really takes negatives (a COA balance)
   * passes "text".
   */
  inputMode?: 'decimal' | 'text';
  required?: boolean;
  isLoading?: boolean;
  loadingMessage?: string;
  fallbackValue?: string | number; // NEW: Value to use when field is empty (for database defaults)
}

/**
 * The loading option shows as the select's choice, as the `selected` prop on it used to do, without
 * React's warning about that prop. Stable, so it runs once per option, when it is created, exactly
 * like the prop: a value the form writes while the list loads is not chosen over again. One
 * difference: a ref never runs in the server render, so before hydration a select that starts out
 * loading shows blank rather than "Loading..." (it is disabled either way).
 */
const selectOnCreate = (option: HTMLOptionElement | null) => {
  if (option) option.selected = true;
};

const FormInput: React.FC<FormInputProps> = ({
  label,
  id,
  type,
  icon,
  register,
  maxLength,
  min,
  max,
  error,
  options,
  placeholder,
  disabled,
  defaultValue,
  onChange,
  className,
  readOnly,
  value,
  formatType = 'none',
  inputMode = 'decimal',
  required = false,
  isLoading = false,
  loadingMessage = 'Loading...',
  fallbackValue
}) => {
  // A money box (formatType "number" or "currency"): commas as you type, the caret kept after the
  // same digit, the phone's number pad, and the form gets exactly what the box shows minus commas.
  const isMoneyFormat = type === 'text' && (formatType === 'number' || formatType === 'currency');
  const [displayValue, setDisplayValue] = useState<string>('');

  useEffect(() => {
    const initialValue = value || defaultValue || '';
    setDisplayValue(isMoneyFormat && initialValue ? moneyTyped(String(initialValue)) : initialValue);
  }, [value, defaultValue, isMoneyFormat]);

  // react-hook-form finds the field by event.target.name, so the form gets a plain event with the
  // field's name. It gets exactly what the field shows, without the thousands commas: never a
  // character the display dropped. A stray "m" typed before Enter would otherwise post "20000m",
  // and payment posting reads that as 0. Not the fallback: an emptied field must stay empty, so
  // `required` stops it.
  const updateForm = (shown: string, eventType: 'change' | 'blur') => {
    const event = { target: { name: register?.name, value: unCommaed(shown) }, type: eventType };
    if (eventType === 'change') register?.onChange(event);
    else register?.onBlur(event);
  };

  const handleMoneyChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const el = event.target;
    const typed = el.value;
    const caret = el.selectionStart ?? typed.length;
    // A second "." would cut the amount at it ("1,250,000.50" -> "1,250.00"): refuse it.
    const refused = /\..*\./.test(typed);
    const shown = refused ? displayValue : moneyTyped(typed);
    const at = refused ? Math.max(0, caret - (typed.length - shown.length)) : caretAfterFormat(typed, caret, shown);
    placeCaret(el, at);
    setDisplayValue(shown);
    updateForm(shown, 'change');
    const raw = unCommaed(shown);
    const finalValue = raw === '' && fallbackValue !== undefined ? String(fallbackValue) : raw;
    // The caller's onChange gets the same comma-free value (fallback applied).
    onChange?.({ ...event, target: { ...event.target, value: finalValue } } as any);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement> | React.ChangeEvent<HTMLSelectElement>) => {
    if (isMoneyFormat) return handleMoneyChange(event as React.ChangeEvent<HTMLInputElement>);
    setDisplayValue(event.target.value);
    register?.onChange(event);
    onChange?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (!isMoneyFormat) {
      register?.onBlur(event);
      return;
    }
    // A plain event, as on change: handed the real one, react-hook-form re-reads the box, commas
    // and all, and a click away then saved "1,250,000". Currency shows its centavos on leaving.
    const shown = formatType === 'currency' ? withCentavos(displayValue) : displayValue;
    setDisplayValue(shown);
    updateForm(shown, 'blur');
  };

  // A money box that holds only a zero ("0.00", as Bank Charges starts) is selected when tapped or
  // tabbed into, so the first key replaces it: typed after "0.00", "15" would be a third and fourth
  // centavo digit and be dropped. On click as well as focus: a click's own caret comes after focus.
  const selectZero = (event: React.SyntheticEvent<HTMLInputElement>) => {
    const el = event.currentTarget;
    if (isMoneyFormat && /^-?0*\.?0*$/.test(el.value) && /\d/.test(el.value)) el.select();
  };
  // UI modernisation B (2026-10-07): one field style everywhere. Borders reach 3:1 (WCAG 1.4.11),
  // focus shows a ring (2.4.7), and the error is text linked to its field (3.3.1).
  const errorId = error ? `${id}-error` : undefined;
  // A money field: currency formatting, or the peso icon its caller used to draw.
  const isMoney = type === 'text' && (formatType === 'currency' || icon === PesoSign);
  const fieldClass = `w-full rounded-lg border bg-white text-sm text-black placeholder:text-body focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:bg-whiter dark:bg-form-input dark:text-white dark:placeholder:text-bodydark dark:focus:border-primary ${error ? 'border-danger' : 'border-field dark:border-field-dark'}`;
  return (
    <div className={`${type === 'checkbox' ? 'flex items-center' : ''} ${className}`}>
      <label
        className={`mb-1.5 block text-sm font-semibold text-black dark:text-white ${type === 'checkbox' ? 'mr-2' : ''}`}
        htmlFor={id}
      >
        {label}
        {required && <span className="ml-1 font-bold text-danger" aria-hidden="true">*</span>}
      </label>
      <div className="relative">
        {type === 'checkbox' ? (
          <input
            className="h-5 w-5 rounded border-field text-primary accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark"
            type={type}
            id={id}
            {...register}
          />
        ) : type === 'select' ? (
          <select
            className={`${fieldClass} h-12 md:h-11 px-4 ${isLoading ? 'cursor-not-allowed opacity-70' : ''}`}
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            {...register}
            onChange={(e) => {
              // Call React Hook Form's onChange first for validation
              if (register?.onChange) {
                register.onChange(e);
              }
              // Then call custom onChange if provided
              if (onChange) {
                onChange(e);
              }
            }}
            disabled={disabled || isLoading}
          >
            {isLoading ? (
              <option value="" disabled ref={selectOnCreate}>
                {loadingMessage}
              </option>
            ) : (
              options && options.map(option => (
                <option key={option.value} value={option.value} hidden={option.hidden}>
                  {option.label}
                </option>
              ))
            )}
          </select>
        ) : (
          <input
            className={`${fieldClass} ${type === 'file' ? 'py-2' : 'mb-0'} h-12 md:h-11 ${isMoney ? 'pl-9 pr-4' : 'px-4'}`}
            type={type}
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            placeholder={placeholder}
            disabled={disabled}
            {...(isMoneyFormat ? {} : { defaultValue })}
            {...register}
            inputMode={isMoneyFormat ? inputMode : undefined}
            onKeyDown={isMoneyFormat ? skipComma : undefined}
            onFocus={isMoneyFormat ? selectZero : undefined}
            onClick={isMoneyFormat ? selectZero : undefined}
            onChange={handleChange}
            onBlur={handleBlur}
            readOnly={readOnly}
            value={isMoneyFormat ? displayValue : value}
            maxLength={maxLength}
            min={min}
            max={max}
          />
        )}
        {isMoney && (
          // The peso sign means something here, unlike the old decorative icons, so it stays as text.
          // Sized to the input's own height, not inset-y-0: the error text below shares this box,
          // and centring on the whole box dropped the ₱ to the input's bottom edge on any error.
          <span className="pointer-events-none absolute left-4 top-0 flex h-12 items-center text-sm text-body md:h-11 dark:text-bodydark" aria-hidden="true">₱</span>
        )}
        {error && (
          <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
            <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
};

export default FormInput;