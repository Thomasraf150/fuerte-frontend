"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'react-feather';
import { toast } from '@/utils/notify';
import { showConfirmationModal } from '@/components/ConfirmationModal';
import { DECIDE_OPEX_REPLENISHMENT, OPEX_PENDING, AtmResult, OpexPending } from '@/graphql/AtmCollectionQueries';
import { amt, gql, useGql } from '@/app/atm-collections/lib';
import { SkeletonBlock } from '@/components/LoadingStates';
import { BulkBar, BulkFailure, BulkResultNote, SelectBox } from '@/components/BulkSelect';
import { useRowSelection } from '@/hooks/useRowSelection';
import { pesoToCents } from '@/utils/paySeveral';
import { formatCurrency } from '@/utils/formatCurrency';

/** Owners approve or decline several at once (audit 2026-12-16, item 16b); the server takes 50 a call. */
const MAX_TICKED = 50;

const DECIDE_MANY = `mutation ($ids: [ID!]!, $approve: Boolean!) {
  decideOpexReplenishments(ids: $ids, approve: $approve) { results { id outcome message } }
}`;

interface BulkItem { id: string; outcome: string; message: string | null }

const idOf = (p: OpexPending): string => String(p.id);
const labelOf = (p: OpexPending): string => `${p.branch_sub_name} ₱${amt(p.amount)}`;
const totalCents = (rows: OpexPending[]): number => rows.reduce((sum, p) => sum + (pesoToCents(p.amount) ?? 0), 0);
/** "₱3.06": whole centavos written out as digits for the one money formatter (no float division). */
const total = (rows: OpexPending[]): string => {
  const c = totalCents(rows);
  return formatCurrency(`${Math.trunc(c / 100)}.${String(c % 100).padStart(2, '0')}`);
};

/** The confirm text for a bulk decision: every replenishment by branch and amount, then the total. */
const reviewText = (rows: OpexPending[], approve: boolean): string =>
  `${rows.map((p) => `${p.branch_sub_name} ₱${amt(p.amount)}`).join(' · ')}. Total ${total(rows)}.` +
  (approve ? ' Each adds to its branch’s OPEX fund.' : ' None is added to a fund.');

function summarise(items: BulkItem[], rows: OpexPending[], approve: boolean): { line: string; failures: BulkFailure[] } {
  const byId = new Map(rows.map((p) => [idOf(p), p]));
  const failures = items.filter((i) => i.outcome === 'not_decided').map((i) => ({
    key: i.id, label: byId.get(i.id) ? labelOf(byId.get(i.id)!) : `#${i.id}`, message: i.message ?? 'Not decided.',
  }));
  const done = items.length - failures.length;
  const verb = approve ? 'Approved' : 'Declined';
  return { line: `${verb} ${done}${failures.length > 0 ? ` · ${failures.length} not ${verb.toLowerCase()}` : ''}`, failures };
}

/** The owners' queue of replenishments: one by one, or tick several and decide them together. */
const OpexApprovals: React.FC = () => {
  const { data, error, loading, reload } = useGql<{ opexPendingReplenishments: OpexPending[] }>(OPEX_PENDING, {});
  const sel = useRowSelection<OpexPending>(idOf, MAX_TICKED);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ line: string; failures: BulkFailure[] } | null>(null);
  const { keepOnly } = sel;

  // A tick only counts while its row is still waiting: one decided on its own, or by another owner,
  // drops out of the bar (and its total) when the list reloads.
  useEffect(() => {
    if (data) keepOnly(data.opexPendingReplenishments.map(idOf));
  }, [data, keepOnly]);

  const decide = async (p: OpexPending, approve: boolean) => {
    const ok = await showConfirmationModal(approve ? 'Approve this replenishment?' : 'Decline this replenishment?',
      `₱${amt(p.amount)} to ${p.branch_sub_name} from account ${p.source_account}: ${p.particulars}`, approve ? 'Approve' : 'Decline');
    if (!ok) return;
    try {
      const { decideOpexReplenishment: res } = await gql<{ decideOpexReplenishment: AtmResult }>(DECIDE_OPEX_REPLENISHMENT, { id: p.id, approve });
      res.status ? toast.success(res.message) : toast.error(res.message);
      if (res.status) reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Not saved.'); }
  };

  const decideTicked = useCallback(async (approve: boolean) => {
    const rows = sel.rows;
    const n = rows.length;
    const title = `${approve ? 'Approve' : 'Decline'} ${n} replenishment${n === 1 ? '' : 's'}?`;
    if (!(await showConfirmationModal(title, reviewText(rows, approve), approve ? `Approve ${n}` : `Decline ${n}`))) return;
    setBusy(true);
    setResult(null);
    try {
      const { decideOpexReplenishments: res } = await gql<{ decideOpexReplenishments: { results: BulkItem[] } }>(
        DECIDE_MANY, { ids: rows.map(idOf), approve });
      const summary = summarise(res.results, rows, approve);
      setResult(summary);
      sel.keepOnly(summary.failures.map((f) => f.key));
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Nothing was decided. Try again.');
    } finally {
      setBusy(false);
    }
  }, [sel, reload]);

  if (error) return <p role="alert" className="text-danger">{error}</p>;
  const rows = data?.opexPendingReplenishments ?? [];
  const allTicked = rows.length > 0 && rows.every(sel.isTicked);
  const someTicked = rows.some(sel.isTicked);

  return (
    <section className="rounded-xl border border-stroke bg-white p-5 shadow-sm dark:border-strokedark dark:bg-boxdark">
      <h2 className="font-display text-lg text-black dark:text-white">Replenishments to approve</h2>
      <p className="mb-4 text-sm text-body">Only the owners can approve. An approved replenishment adds to the branch&apos;s OPEX fund. Tick several to decide them together.</p>
      {result && <BulkResultNote line={result.line} failures={result.failures} onDismiss={() => setResult(null)} />}
      {loading && !data && <SkeletonBlock rows={5} label="Loading…" />}
      {rows.length > 1 && (
        <div className="mb-2 flex items-center gap-2 pl-4 text-sm text-body dark:text-bodydark">
          <SelectBox label="Tick every replenishment" checked={allTicked} indeterminate={someTicked && !allTicked} disabled={sel.full && !allTicked} onChange={() => sel.togglePage(rows)} />
          <span aria-hidden="true">Tick all</span>
        </div>
      )}
      <ul className="flex flex-col gap-3">
        {rows.map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${sel.isTicked(p) ? 'border-primary bg-primary/5 dark:border-olive-300' : 'border-stroke dark:border-strokedark'}`}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <SelectBox label={`Tick ${labelOf(p)}`} checked={sel.isTicked(p)} disabled={sel.full && !sel.isTicked(p)} onChange={() => sel.toggle(p)} />
              <div className="min-w-0">
                <p className="font-semibold">{p.branch_sub_name} · <span className="atm-num">₱{amt(p.amount)}</span> from account {p.source_account}</p>
                <p className="text-sm text-body">{p.particulars} · {p.entry_date} · asked by {p.requested_by_name}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => decide(p, true)} disabled={busy} className="min-h-12 rounded-lg bg-success px-4 text-sm font-semibold text-white disabled:opacity-60 lg:min-h-9">Approve</button>
              <button type="button" onClick={() => decide(p, false)} disabled={busy} className="min-h-12 rounded-lg border border-danger px-4 text-sm font-semibold text-danger disabled:opacity-60 lg:min-h-9">Decline</button>
            </div>
          </li>
        ))}
        {rows.length === 0 && !loading && <li className="text-body">Nothing waiting for approval.</li>}
      </ul>
      <BulkBar count={sel.count} max={sel.max} noun={['replenishment', 'replenishments']} onClear={sel.clear} busy={busy}
        note={<>Total <b className="tabular-nums text-black dark:text-white">{total(sel.rows)}</b></>}>
        <button type="button" disabled={busy} onClick={() => decideTicked(false)}
          className="inline-flex min-h-12 items-center justify-center gap-1.5 border border-danger bg-white px-4 text-sm font-semibold text-danger hover:bg-danger/10 disabled:opacity-60 lg:min-h-10 dark:bg-boxdark">
          <X size={16} aria-hidden="true" /> Decline {sel.count}
        </button>
        <button type="button" disabled={busy} onClick={() => decideTicked(true)}
          className="inline-flex min-h-12 items-center justify-center gap-1.5 border border-primary bg-primary px-4 text-sm font-semibold text-white hover:bg-olive-700 disabled:opacity-60 lg:min-h-10">
          <Check size={16} aria-hidden="true" /> {busy ? 'Deciding…' : `Approve ${sel.count}`}
        </button>
      </BulkBar>
    </section>
  );
};

export default OpexApprovals;
