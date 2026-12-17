"use client";

import React from 'react';
import type { TableColumn } from 'react-data-table-component';
import { X } from 'react-feather';
import type { RowSelection } from '@/hooks/useRowSelection';

/**
 * Bulk select for lists (audit 2026-12-16, items 16-17), shaped on Payment Posting's Pay multiple:
 * visible checkboxes (never long-press only, NN/g + Material selection guidance), a docked bar with
 * the count, a "12 of 30" tally toward the cap, Clear, and ONE primary button that carries the count.
 * The checkbox sits inside a 48px label so the whole square is the tap target on a phone; its click
 * never opens the row (CustomDatatable's whole-row open ignores clicks on a label or input).
 */

interface BoxProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
  indeterminate?: boolean;
  /** Cover the whole (position: relative) table cell, so a tap anywhere in it ticks, never opens the row. */
  fill?: boolean;
}

export const SelectBox: React.FC<BoxProps> = ({ checked, disabled, label, onChange, indeterminate, fill }) => {
  const box = (
    <input
      type="checkbox"
      className="h-5 w-5 cursor-[inherit] accent-primary"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      ref={(el) => { if (el) el.indeterminate = Boolean(indeterminate); }}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
    />
  );
  return (
    <label
      className={`${fill ? 'absolute inset-0 flex items-start' : '-m-2 inline-flex h-12 w-12 shrink-0 items-center'} justify-center ${disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
      title={disabled ? 'Limit reached' : undefined}
    >
      {/* In a cell the box stays in the row's first 56px (useDatatableTheme's row height), not the
          middle: a hovered row un-clips its text and grows (styles.css), and a centred box jumped
          ~44px down as the pointer reached it (regress trace 2026-12-17_1300, bulk-approve). */}
      {fill ? <span className="flex h-14 items-center">{box}</span> : box}
    </label>
  );
};

/**
 * The first table column: a box per row, and a box in the header that ticks this page's eligible
 * rows (this page only, up to the cap). Rows `eligible` rejects get no box; `whyNot`, when given,
 * puts a short reason in that cell instead (a row that looks pickable but is not says why).
 * A tap anywhere in the cell ticks: the box's label fills the cell (`fill`), and CustomDatatable's
 * whole-row open ignores a click on a label. ignoreRowClick does the same for onRowClicked lists.
 */
export function selectColumn<T>(
  sel: RowSelection<T>,
  page: T[],
  labelOf: (row: T) => string,
  eligible: (row: T) => boolean = () => true,
  whyNot?: (row: T) => string | null,
): TableColumn<T> {
  const pickable = page.filter(eligible);
  const tickedHere = pickable.filter(sel.isTicked).length;
  return {
    id: 'bulk-select',
    name: pickable.length > 0 ? (
      <SelectBox
        label="Tick every row on this page"
        checked={tickedHere > 0 && tickedHere === pickable.length}
        indeterminate={tickedHere > 0 && tickedHere < pickable.length}
        disabled={sel.full && tickedHere < pickable.length}
        onChange={() => sel.togglePage(pickable)}
      />
    ) : '',
    // No fixed width (table column standard): a floor for the 48px box, and no share of the spare width.
    minWidth: '64px',
    grow: 0,
    style: { position: 'relative' },
    ignoreRowClick: true,
    cell: (row) => {
      if (eligible(row)) {
        return (
          <SelectBox
            label={`Tick ${labelOf(row)}`}
            checked={sel.isTicked(row)}
            disabled={sel.full && !sel.isTicked(row)}
            onChange={() => sel.toggle(row)}
            fill
          />
        );
      }
      const why = whyNot?.(row);
      return why ? <span className="text-[11px] leading-tight text-body dark:text-bodydark">{why}</span> : null;
    },
  };
}

interface BarProps {
  count: number;
  max: number;
  /** "loan" / "loans": what is counted. */
  noun: [string, string];
  onClear: () => void;
  busy?: boolean;
  /** The bar's one primary button (or two, for approve / decline). */
  children: React.ReactNode;
  /** One line under the count, e.g. what the button will do. */
  note?: React.ReactNode;
}

/**
 * Docked to the bottom of the screen while anything is ticked, on phones and desktops alike, so
 * the action stays in reach while the list scrolls (the Pay multiple panel's phone layout).
 */
export const BulkBar: React.FC<BarProps> = ({ count, max, noun, onClear, busy, children, note }) => {
  if (count === 0) return null;
  const pct = Math.min(100, Math.round((count / max) * 100));
  const near = count >= max - Math.ceil(max / 6);
  return (
    <section
      aria-label="Ticked rows"
      className="sticky bottom-0 z-30 mt-4 rounded-t-2xl border-t-2 border-primary bg-white px-4 py-3 shadow-[0_-8px_24px_rgba(40,38,26,0.12)] sm:px-6 dark:bg-boxdark"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1" role="status">
          <p className="text-sm text-black dark:text-white">
            <span className="font-display text-2xl font-semibold tabular-nums">{count}</span>{' '}
            {count === 1 ? noun[0] : noun[1]} ticked
            <span className={`ml-2 text-xs tabular-nums ${near ? 'font-semibold text-[#8A6312] dark:text-accent' : 'text-body dark:text-bodydark'}`}>
              {count} of {max}{count >= max ? ' · limit reached' : ''}
            </span>
          </p>
          <div className="mt-1 h-1 w-full max-w-48 overflow-hidden rounded-full bg-whiten dark:bg-meta-4" aria-hidden="true">
            <div className={`h-full rounded-full ${near ? 'bg-accent' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
          </div>
          {note && <p className="mt-1 text-xs text-body dark:text-bodydark">{note}</p>}
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
          <button
            type="button"
            onClick={onClear}
            disabled={busy}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 border border-field bg-white px-4 text-sm font-semibold text-black hover:border-primary hover:text-primary disabled:opacity-60 lg:min-h-10 dark:border-field-dark dark:bg-boxdark dark:text-white"
          >
            <X size={16} aria-hidden="true" /> Clear
          </button>
          {children}
        </div>
      </div>
    </section>
  );
};

export interface BulkFailure {
  key: string;
  label: string;
  message: string;
}

interface ResultProps {
  /** "Approved 9 · 1 not approved". */
  line: string;
  failures: BulkFailure[];
  onDismiss: () => void;
}

/**
 * What a bulk action did: one line, then each item that was not done with the server's reason.
 * The failed rows stay ticked, so a retry is one tap (bulk-action guidance: report per item, never
 * a bare success or a bare error). The heading takes focus once per new result, never on a re-render
 * (an inline ref callback would pull focus back on every tick).
 */
export const BulkResultNote: React.FC<ResultProps> = ({ line, failures, onDismiss }) => {
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, [line, failures]);
  return (
  <section
    aria-labelledby="bulk-result-line"
    className={`mb-4 rounded-lg border-l-4 px-4 py-3 ${failures.length > 0 ? 'border-accent bg-[#FBEFD2] dark:bg-[#3B3020]' : 'border-success bg-success/10'}`}
  >
    <div className="flex items-start gap-3">
      <h3
        id="bulk-result-line"
        tabIndex={-1}
        ref={heading}
        className="flex-1 text-sm font-semibold text-black outline-none dark:text-white"
      >
        {line}
      </h3>
      <button type="button" onClick={onDismiss} className="-m-2 inline-flex h-12 w-12 items-center justify-center text-body dark:text-bodydark" aria-label="Dismiss">
        <X size={16} aria-hidden="true" />
      </button>
    </div>
    {failures.length > 0 && (
      <ul className="mt-1 space-y-1 text-sm text-black dark:text-white">
        {failures.map((f) => (
          <li key={f.key}><b>{f.label}</b>: {f.message}</li>
        ))}
      </ul>
    )}
  </section>
  );
};
