"use client";

import React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { COLLECTIONS_BY_GROUP, type CollectionsByGroup, type GroupCollectionCell } from '@/graphql/CollectionReportsQueries';
import { amt, useGql } from '@/app/atm-collections/lib';
import { SkeletonBlock } from '@/components/LoadingStates';
import '@/app/atm-collections/atm.css';
import '@/css/print.css';

const YM = /^\d{4}-\d{2}$/;
const CLIENT = /^(\d+|others)$/;

/** Today's "YYYY-MM" in Manila. */
const thisMonth = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 7);

/** The month `n` months before `ym`, as "YYYY-MM". */
function shift(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7);
}

/** The server's cap (CollectionsByGroupService::MAX_MONTHS): the pickers never offer a longer range. */
const MAX_MONTHS = 24;
const later = (a: string, b: string) => (a > b ? a : b);
const earlier = (a: string, b: string) => (a < b ? a : b);

function presets(now: string): { label: string; from: string; to: string }[] {
  const year = Number(now.slice(0, 4));
  return [
    { label: 'Last 12 months', from: shift(now, 11), to: now },
    { label: `${year} so far`, from: `${year}-01`, to: now },
    { label: String(year - 1), from: `${year - 1}-01`, to: `${year - 1}-12` },
  ];
}

/** One CSV field: quoted when it holds a comma, quote or line break. */
const csvField = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The table as CSV, amounts exactly as the server sent them (decimal strings, no float). */
function downloadCsv(r: CollectionsByGroup): void {
  const line = (cells: string[]) => cells.map(csvField).join(',');
  const amounts = (cells: GroupCollectionCell[]) => cells.map((c) => c.amount);
  const rows = [
    line(['Month', ...r.groups, 'Total']),
    ...r.months.map((m) => line([m.month, ...amounts(m.cells), m.total])),
    line(['Total', ...amounts(r.totals), r.total]),
  ];
  const url = URL.createObjectURL(new Blob([rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `collections-by-group_${r.from}_${r.to}${r.clients.length ? `_${r.client_label.replace(/[^A-Za-z0-9]+/g, '-')}` : ''}.csv` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoked a moment later: some browsers start the download after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Total collections per group (FA–FD) per month, for the Owner: the Summary Ticket's Total Collection,
 * rolled up by the group of the loan's branch. The range lives in the URL (?from=2026-01&to=2026-10).
 */
const ByGroupHome: React.FC = () => {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = thisMonth();
  const from = YM.test(params.get('from') ?? '') ? String(params.get('from')) : shift(now, 11);
  const to = YM.test(params.get('to') ?? '') ? String(params.get('to')) : now;
  // Loan clients to show (?clients=2,1,others): loan_clients ids and/or "others"; none = all clients.
  const clients = Array.from(new Set((params.get('clients') ?? '').split(',').filter((c) => CLIENT.test(c))));
  const { data, error, loading } = useGql<{ collectionsByGroup: CollectionsByGroup }>(COLLECTIONS_BY_GROUP, { from, to, clients });
  // Only the report for the months chosen: useGql keeps the last answer through a refusal or a new load,
  // and an older range must not stay on screen, or go out as CSV/print, under the new one.
  const answer = data?.collectionsByGroup;
  const r = answer && answer.from === from && answer.to === to && answer.clients.join(',') === clients.join(',') ? answer : undefined;
  const go = (f: string, t: string, c: string[]) =>
    router.replace(`${pathname}?from=${f}&to=${t}${c.length ? `&clients=${c.join(',')}` : ''}`);
  const setRange = (f: string, t: string) => go(f, t, clients);

  return (
    <div className="atm-root flex flex-col gap-6">
      <Controls from={from} to={to} now={now} setRange={setRange} report={r} />
      {answer && <ClientFilter options={answer.client_options} chosen={clients} onChange={(c) => go(from, to, c)} />}
      {error && !loading && !r && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-danger/10 p-4 text-danger">
          <span>{error}</span>
          {!answer && clients.length > 0 && (
            <button type="button" onClick={() => go(from, to, [])} className="min-h-[48px] rounded-full border border-danger px-4 font-semibold">Show all clients</button>
          )}
        </div>
      )}
      {loading && !r && (
        <div className="rounded-xl border border-stroke bg-white p-5 shadow-sm dark:border-strokedark dark:bg-boxdark">
          <SkeletonBlock rows={6} label="Adding up collections…" />
        </div>
      )}
      {r && <Ledger r={r} now={now} />}
    </div>
  );
};

const FIELD = 'min-h-12 rounded-lg border border-stroke bg-transparent px-3 font-normal dark:border-strokedark';
const BUTTON = 'min-h-12 rounded-lg px-4 text-sm font-semibold';

/**
 * A month box that keeps what is being typed and sends only a whole YYYY-MM, so a
 * half-typed value (Firefox's text box, Chrome's year typed digit by digit) never reaches the URL.
 */
const MonthInput: React.FC<{ id: string; value: string; min: string; max: string; onCommit: (v: string) => void }> = ({ id, value, min, max, onCommit }) => {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => setDraft(value), [value]);
  return (
    <>
      <input id={id} type="month" value={draft} min={min} max={max} className={FIELD} aria-describedby={`${id}-hint`}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          // A whole month goes out even outside min..max, so the server's refusal says why.
          if (YM.test(v) && v !== value) onCommit(v);
        }}
        onBlur={() => setDraft(value)} />
      {/* Desktop Firefox and Safari show a plain text box here (no month picker), so say the format.
          aria-hidden keeps it out of the label's name; aria-describedby still reads it as the description. */}
      <span id={`${id}-hint`} aria-hidden="true" className="text-xs font-normal text-body">e.g. 2026-03</span>
    </>
  );
};

/**
 * Which loan clients to count: pick one or more (toggle buttons, aria-pressed); "All clients" clears the
 * pick. A picked chip carries a check, so this pick-several row reads apart from the pick-one presets.
 */
const ClientFilter: React.FC<{ options: { id: string; name: string }[]; chosen: string[]; onChange: (c: string[]) => void }> = ({ options, chosen, onChange }) => {
  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
    onChange(options.map((o) => o.id).filter((o) => next.includes(o)));
  };
  const chip = (on: boolean) => `inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${on
    ? 'bg-primary text-white' : 'border border-stroke bg-white text-black hover:border-primary dark:border-strokedark dark:bg-boxdark dark:text-white'}`;
  return (
    <section aria-labelledby="cbg-clients" className="no-print flex flex-col gap-2">
      <h2 id="cbg-clients" className="text-sm font-semibold text-black dark:text-white">Clients</h2>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={chosen.length === 0} onClick={() => onChange([])} className={chip(chosen.length === 0)}>All clients</button>
        {options.map((o) => {
          const on = chosen.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => toggle(o.id)} className={chip(on)}>
              {on && <span aria-hidden="true">✓</span>}{o.name}
            </button>
          );
        })}
      </div>
    </section>
  );
};

const Controls: React.FC<{ from: string; to: string; now: string; setRange: (f: string, t: string) => void; report?: CollectionsByGroup }> = ({ from, to, now, setRange, report }) => (
  <section aria-label="Months to show" className="no-print flex flex-col gap-3">
    <div className="flex flex-wrap gap-2">
      {presets(now).map((p, i, all) => {
        // In December two presets are the same range: only the first is shown as pressed.
        const on = i === all.findIndex((q) => q.from === from && q.to === to);
        return (
          <button key={p.label} type="button" aria-pressed={on} onClick={() => setRange(p.from, p.to)}
            className={`min-h-12 rounded-full px-4 text-sm font-semibold ${on ? 'bg-primary text-white' : 'border border-stroke bg-white text-black hover:border-primary dark:border-strokedark dark:bg-boxdark dark:text-white'}`}>
            {p.label}
          </button>
        );
      })}
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <label htmlFor="cbg-from" className="flex flex-col gap-1 text-sm font-semibold text-black dark:text-white">From
        <MonthInput id="cbg-from" value={from} min={later('2022-01', shift(to, MAX_MONTHS - 1))} max={to} onCommit={(v) => setRange(v, to)} />
      </label>
      <label htmlFor="cbg-to" className="flex flex-col gap-1 text-sm font-semibold text-black dark:text-white">To
        <MonthInput id="cbg-to" value={to} min={from} max={earlier(now, shift(from, 1 - MAX_MONTHS))} onCommit={(v) => setRange(from, v)} />
      </label>
      <div className="flex gap-2 sm:ml-auto">
        <button type="button" disabled={!report} onClick={() => report && downloadCsv(report)}
          className={`${BUTTON} bg-primary text-white disabled:opacity-50`}>Download CSV</button>
        <button type="button" disabled={!report} onClick={() => window.print()}
          className={`${BUTTON} border border-stroke bg-white text-black hover:border-primary disabled:opacity-50 dark:border-strokedark dark:bg-boxdark dark:text-white`}>Print</button>
      </div>
    </div>
  </section>
);

/**
 * Olive wash behind a cell, stronger for a group's better months, so a weak month stands out down a
 * column. Shading only: Number() never touches a figure that is shown or downloaded.
 */
function shade(amount: string, best: number): React.CSSProperties | undefined {
  const share = best > 0 ? Number(amount) / best : 0;
  return share > 0 ? { backgroundColor: `rgba(90, 107, 44, ${(0.05 + 0.2 * share).toFixed(3)})` } : undefined;
}

const Ledger: React.FC<{ r: CollectionsByGroup; now: string }> = ({ r, now }) => {
  const best = r.groups.map((_, i) => Math.max(0, ...r.months.map((m) => Number(m.cells[i]?.amount ?? 0))));
  const soFar = (month: string) => (month === now ? ' (so far)' : '');
  return (
    <section aria-labelledby="cbg-title" className="atm-card rounded-xl border border-stroke bg-white p-5 shadow-sm dark:border-strokedark dark:bg-boxdark">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="cbg-title" className="font-display text-2xl text-black dark:text-white">Total collections by group</h2>
          <p className="text-sm text-body">{r.label} · <span className="font-semibold text-black dark:text-white">{r.client_label}</span></p>
        </div>
        <p className="font-display text-3xl text-black dark:text-white"><span className="atm-num">₱{amt(r.total)}</span></p>
      </div>

      <div className="mt-4 hidden overflow-x-auto md:block print:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Total collections by group, {r.label}</caption>
          <thead className="text-left text-xs uppercase tracking-wide text-body">
            <tr>
              <th scope="col" className="py-2 pr-4">Month</th>
              {r.groups.map((g) => <th key={g} scope="col" className="py-2 pr-4 text-right">{g}</th>)}
              <th scope="col" className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {r.months.map((m) => (
              <tr key={m.month} className="border-t border-stroke dark:border-strokedark">
                <th scope="row" className="py-2 pr-4 text-left font-semibold text-black dark:text-white">{m.label}{soFar(m.month)}</th>
                {m.cells.map((c, i) => (
                  <td key={c.group} className="atm-num px-2 py-2 pr-4 text-right" style={shade(c.amount, best[i])}>{amt(c.amount)}</td>
                ))}
                <td className="atm-num py-2 text-right font-semibold text-black dark:text-white">{amt(m.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#e3a92e] font-semibold text-black dark:text-white">
              <th scope="row" className="py-3 pr-4 text-left">Total</th>
              {r.totals.map((c) => <td key={c.group} className="atm-num py-3 pr-4 text-right">{amt(c.amount)}</td>)}
              <td className="atm-num py-3 text-right font-display text-base">{amt(r.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ol className="mt-4 flex flex-col gap-3 md:hidden print:hidden" aria-label={`Total collections by group, ${r.label}`}>
        {r.months.map((m) => (
          <li key={m.month} className="rounded-lg border border-stroke p-4 dark:border-strokedark">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-black dark:text-white">{m.label}{soFar(m.month)}</span>
              <span className="atm-num font-display text-lg text-black dark:text-white">₱{amt(m.total)}</span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {m.cells.map((c) => (
                <div key={c.group} className="flex justify-between gap-2">
                  <dt className="text-body">{c.group}</dt>
                  <dd className="atm-num text-black dark:text-white">{amt(c.amount)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
        <li className="rounded-lg border-2 border-[#e3a92e] p-4">
          <span className="font-semibold text-black dark:text-white">Total, {r.label}</span>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {r.totals.map((c) => (
              <div key={c.group} className="flex justify-between gap-2">
                <dt className="text-body">{c.group}</dt>
                <dd className="atm-num font-semibold text-black dark:text-white">{amt(c.amount)}</dd>
              </div>
            ))}
          </dl>
        </li>
      </ol>

      <p className="mt-4 text-xs text-body">
        The Summary Ticket&apos;s Total Collection: Collection payments by payment date, counted under the group of the
        loan&apos;s branch. A month still in progress counts what has been posted so far.
      </p>
    </section>
  );
};

export default ByGroupHome;
