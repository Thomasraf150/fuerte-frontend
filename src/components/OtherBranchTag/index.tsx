"use client";

import React, { useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useStore } from 'zustand';
import { useAuthStore } from '@/store';
import { DataChartOfAccountList, DataSubBranches } from '@/utils/DataTypes';

/**
 * Statements for one branch list the accounts it owns plus any other branch's account it posted to
 * (RCBC Buendia under Nueva Vizcaya). These pieces mark the second kind with a gold tag naming the
 * owner and count them in a note (Heidi, 2026-12-14). Used by the Balance Sheet and the Income
 * Statement. Display only: nothing here changes a figure, and nothing prints.
 */

/** The Chart of Accounts owner of an account the picked branch posted to but does not own. */
export type Elsewhere = { id: string; subId: string; where: string };

const TAG_CLASS = 'no-print ml-2 inline-flex items-center rounded-sm border-l-2 border-accent bg-accent/10 px-1.5 py-0.5 align-middle text-[11px] font-medium text-[#8A6312] dark:text-accent'; // #8A6312 = BRAND.accentText (gold readable on white)

/**
 * Marks the accounts another branch owns, for the one branch picked.
 * @param coa the Chart of Accounts tree (useCoa's coaDataAccount); account numbers are unique and
 *   are what statement rows carry. A blank branch is company-wide and never marked.
 * @param subs the picked branch's sub-branches (useBranches' dataBranchSub), for "All Sub-Branches".
 * A group or the whole company marks nothing: there every branch in the selection counts as ours.
 */
export function useOtherBranchAccounts(
  coa: DataChartOfAccountList[] | undefined,
  branchId: string,
  branchSubId: string,
  subs: DataSubBranches[] | undefined,
) {
  // Only the Owner may open another branch's account (AccountDetailQuery answers "not found" to
  // anyone else), so for everyone else the tag is plain text.
  const canOpen = useStore(useAuthStore, (state) => state.user?.role?.code === 'OWN');

  const ownerByNumber = useMemo(() => {
    const map = new Map<string, Elsewhere>();
    const walk = (accounts?: DataChartOfAccountList[]) => accounts?.forEach((a) => {
      if (a.branch_sub_id) {
        map.set(String(a.number), { id: String(a.id), subId: String(a.branch_sub_id), where: a.branch_sub?.name ?? 'another branch' });
      }
      walk(a.subAccounts);
    });
    walk(coa);
    return map;
  }, [coa]);

  const pickedSubIds = useMemo(() => {
    if (branchId === 'all' || !branchSubId) return null;
    if (branchSubId !== 'all') return new Set([branchSubId]);
    return subs ? new Set(subs.map((s) => String(s.id))) : null;
  }, [branchId, branchSubId, subs]);

  /** The other branch that owns this account number, or undefined (ours, company-wide, or nothing picked). */
  const elsewhereOf = useCallback((number: unknown): Elsewhere | undefined => {
    if (!pickedSubIds || number === null || number === undefined) return undefined;
    const owner = ownerByNumber.get(String(number));
    return owner && !pickedSubIds.has(owner.subId) ? owner : undefined;
  }, [pickedSubIds, ownerByNumber]);

  return { elsewhereOf, canOpen };
}

/** The gold tag after an account name: a link to the account for the Owner, plain text otherwise. */
export const OtherBranchTag: React.FC<{ accountName: string; elsewhere?: Elsewhere; canOpen: boolean }> = ({ accountName, elsewhere, canOpen }) => {
  if (!elsewhere) return null;
  const label = <>{elsewhere.where}&rsquo;s account</>;
  return canOpen ? (
    <Link
      href={`/accounting/coa/${elsewhere.id}`}
      className={`${TAG_CLASS} hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40`}
      title={`This account belongs to ${elsewhere.where}. Open it to see its entries.`}
      aria-label={`${accountName} belongs to ${elsewhere.where}. Open the account.`}
    >
      {label}
    </Link>
  ) : (
    <span className={TAG_CLASS} title={`This account belongs to ${elsewhere.where}.`}>{label}</span>
  );
};

/** One line above the statement counting the tagged accounts; nothing when there are none. */
export const OtherBranchNote: React.FC<{ count: number; canOpen: boolean; className?: string }> = ({ count, canOpen, className = '' }) => {
  if (count <= 0) return null;
  const one = count === 1;
  return (
    <p className={`no-print border-l-2 border-accent bg-accent/10 px-3 py-2 text-xs text-black dark:text-white ${className}`}>
      {one ? '1 account' : `${count} accounts`} listed below {one ? 'belongs' : 'belong'} to another branch, but this branch posted to{' '}
      {one ? 'it' : 'them'}.{' '}
      {canOpen && <>Open a gold tag to see that account&apos;s entries. </>}
      If an account really is this branch&apos;s, change its Branch with Edit in Chart of Accounts;
      if not, check that this branch&apos;s entries belong on it.
    </p>
  );
};
