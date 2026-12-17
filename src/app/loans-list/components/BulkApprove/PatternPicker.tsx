import React, { useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import {
  DAY_OF_MONTH_OPTIONS,
  SEMI_MONTHLY_PRESETS,
  THRICE_MONTHLY_PRESET,
  WEEKDAY_LABELS,
} from '@/utils/effectivityDateUtils';
import { BULK_PATTERNS, BulkPattern, PatternSettings } from './schedulePlan';

/**
 * One payment pattern for every ticked loan: the choices single approve's TabForms offer (same
 * presets, same day pills, Mon-Sat), minus Manual Date. Pills are 48px buttons with aria-pressed.
 */
export const REF_DATE_ID = 'bulk-ref-date';

interface Props {
  value: PatternSettings;
  onChange: (next: PatternSettings) => void;
  disabled: boolean;
}

const pill = (active: boolean) =>
  `min-h-12 min-w-12 rounded-full px-4 text-sm font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 ${
    active
      ? 'bg-primary text-white shadow-sm'
      : 'bg-whiten text-black hover:bg-[#E9E4D2] dark:bg-meta-4 dark:text-bodydark dark:hover:bg-strokedark'
  }`;

const Group: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <div role="group" aria-labelledby={id}>
    <h4 id={id} className="mb-1.5 text-sm font-semibold text-black dark:text-white">{title}</h4>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

const SEMI = [...SEMI_MONTHLY_PRESETS.map((p) => ({ label: p.label, days: [p.day1, p.day2] })), { label: 'Custom', days: [] as number[] }];
const THRICE = [
  { label: THRICE_MONTHLY_PRESET.label, days: [THRICE_MONTHLY_PRESET.day1, THRICE_MONTHLY_PRESET.day2, THRICE_MONTHLY_PRESET.day3] },
  { label: 'Custom', days: [] as number[] },
];

const PatternPicker: React.FC<Props> = ({ value, onChange, disabled }) => {
  const [preset, setPreset] = useState<string | null>(null);
  const [custom, setCustom] = useState<string[]>(['', '', '']);
  const set = (patch: Partial<PatternSettings>) => onChange({ ...value, ...patch });

  const choosePattern = (pattern: BulkPattern) => {
    setPreset(null);
    setCustom(['', '', '']);
    onChange({ ...value, pattern, days: [], weekday: null });
  };
  const choosePreset = (label: string, days: number[]) => {
    setPreset(label);
    set({ days: label === 'Custom' ? customDays(custom, value.pattern === 'thrice_a_month' ? 3 : 2) : days });
  };
  const typeCustom = (i: number, text: string) => {
    const next = custom.map((c, j) => (j === i ? text.replace(/\D/g, '').slice(0, 2) : c));
    setCustom(next);
    set({ days: customDays(next, value.pattern === 'thrice_a_month' ? 3 : 2) });
  };

  return (
    <div className="space-y-4">
      <Group id="bulk-pattern-title" title="Payment pattern">
        {BULK_PATTERNS.map((p) => (
          <button key={p.key} type="button" aria-pressed={value.pattern === p.key} disabled={disabled}
            className={pill(value.pattern === p.key)} onClick={() => choosePattern(p.key)}>{p.label}</button>
        ))}
      </Group>
      <p className="text-xs text-body dark:text-bodydark">Manual dates are typed loan by loan: approve those on the loan&apos;s own page.</p>
      {value.pattern && (
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <div>
            <label htmlFor={REF_DATE_ID} className="mb-1.5 block text-sm font-semibold text-black dark:text-white">Reference date</label>
            <DatePicker id={REF_DATE_ID} selected={value.refDate} onChange={(d: Date | null) => set({ refDate: d })} dateFormat="MM/dd/yyyy"
              disabled={disabled} placeholderText="MM/DD/YYYY"
              className="h-12 w-44 rounded-lg border border-field bg-white px-4 text-sm text-black focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white" />
          </div>
          <DayChoice value={value} preset={preset} custom={custom} disabled={disabled}
            onDays={(days) => set({ days })} onWeekday={(weekday) => set({ weekday })} onPreset={choosePreset} onCustom={typeCustom} />
        </div>
      )}
    </div>
  );
};

/** Typed custom days, as numbers, once `count` boxes hold something; [] until then. */
function customDays(texts: string[], count: number): number[] {
  const typed = texts.slice(0, count);
  return typed.every((t) => t !== '') ? typed.map((t) => parseInt(t, 10)) : [];
}

interface DayProps {
  value: PatternSettings;
  preset: string | null;
  custom: string[];
  disabled: boolean;
  onDays: (days: number[]) => void;
  onWeekday: (weekday: number) => void;
  onPreset: (label: string, days: number[]) => void;
  onCustom: (i: number, text: string) => void;
}

const DayChoice: React.FC<DayProps> = ({ value, preset, custom, disabled, onDays, onWeekday, onPreset, onCustom }) => {
  switch (value.pattern) {
    case 'day_of_the_week':
      return (
        <Group id="bulk-day-title" title="Weekday">
          {[1, 2, 3, 4, 5, 6].map((d) => (
            <button key={d} type="button" aria-pressed={value.weekday === d} disabled={disabled}
              className={pill(value.weekday === d)} onClick={() => onWeekday(d)}>{WEEKDAY_LABELS[d]}</button>
          ))}
        </Group>
      );
    case 'twice_a_month':
    case 'thrice_a_month': {
      const options = value.pattern === 'twice_a_month' ? SEMI : THRICE;
      const boxes = value.pattern === 'twice_a_month' ? 2 : 3;
      return (
        <div className="space-y-2">
          <Group id="bulk-day-title" title="Cutoff days">
            {options.map((o) => (
              <button key={o.label} type="button" aria-pressed={preset === o.label} disabled={disabled}
                className={pill(preset === o.label)} onClick={() => onPreset(o.label, o.days)}>{o.label}</button>
            ))}
          </Group>
          {preset === 'Custom' && (
            <div className="flex items-center gap-1">
              {Array.from({ length: boxes }, (_, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span aria-hidden="true" className="font-medium text-body">/</span>}
                  <input type="text" inputMode="numeric" value={custom[i]} disabled={disabled} aria-label={`Cutoff day ${i + 1}`}
                    onChange={(e) => onCustom(i, e.target.value)} placeholder="Day"
                    className="h-12 w-16 rounded-lg border border-field bg-white px-2 text-center text-sm text-black focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white" />
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      );
    }
    default:
      return (
        <Group id="bulk-day-title" title="Day of the month">
          {DAY_OF_MONTH_OPTIONS.map((d) => (
            <button key={d} type="button" aria-pressed={value.days[0] === d} disabled={disabled}
              className={pill(value.days[0] === d)} onClick={() => onDays([d])}>{d}</button>
          ))}
        </Group>
      );
  }
};

export default PatternPicker;
