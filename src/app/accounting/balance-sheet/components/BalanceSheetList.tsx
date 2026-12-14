"use client";

import { SkeletonBlock } from '@/components/LoadingStates';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardBody } from '@/components/Card';
import { useForm, SubmitHandler, Controller } from 'react-hook-form';
import CustomDatatable from '@/components/CustomDatatable';
import ReactSelect from '@/components/ReactSelect';
import useFinancialStatement from '@/hooks/useFinancialStatement';
import { GitBranch, SkipBack } from 'react-feather';
import { showConfirmationModal } from '@/components/ConfirmationModal';
import { DataLoanProceedList, DataAccBalanceSheet } from '@/utils/DataTypes';
import { Elsewhere, OtherBranchNote, OtherBranchTag, useOtherBranchAccounts } from '@/components/OtherBranchTag';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import '../styles.css';
import useCoa from '@/hooks/useCoa';
import useBranches from '@/hooks/useBranches';
import { formatCurrency } from '@/utils/formatCurrency';
import { rt, indent } from '@/components/ReportTable';
import { dateOf, manilaToday } from '@/utils/reportPeriod';
import { useStore } from 'zustand';
import { useAuthStore } from '@/store';

// Typing a date fires a change per keystroke; wait for a pause before asking the server.
const DATE_SETTLE_MS = 400;

// Total Assets closes the statement, so it gets the double rule; the other totals get a single rule.
const BS_SECTIONS = [
  { title: 'ASSETS', key: 'assets', totalLabel: 'TOTAL ASSETS', totalKey: 'total_assets', rule: 'grand' },
  { title: 'LIABILITIES', key: 'liabilities', totalLabel: 'TOTAL LIABILITIES', totalKey: 'total_liabilities', rule: 'subtotal' },
  { title: 'EQUITY', key: 'equity', totalLabel: 'TOTAL EQUITY', totalKey: 'total_equity', rule: 'subtotal' },
] as const;

/**
 * One account line: parents (level 0) bold, sub-accounts indented 16px per level and regular.
 * An account another branch owns carries the gold OtherBranchTag (Heidi, 2026-12-14).
 */
const AccountRow: React.FC<{ account: any; level: 0 | 1 | 2; elsewhere?: Elsewhere; canOpen?: boolean }> = ({ account, level, elsewhere, canOpen }) => {
  const weight = level === 0 ? 'font-semibold' : '';
  return (
    <tr className="hover:bg-whiten dark:hover:bg-meta-4">
      <td className={`${rt.tdPin} ${weight}`} style={indent(level)}>
        {account.account_name}
        <OtherBranchTag accountName={account.account_name} elsewhere={elsewhere} canOpen={!!canOpen} />
      </td>
      <td className={`${rt.td} text-body dark:text-bodydark`}>{account.number}</td>
      <td className={`${rt.tdNum} ${weight}`}>{formatCurrency(account.balance)}</td>
    </tr>
  );
};

interface Option {
  value: string;
  label: string;
  hidden?: boolean;
}

const BalanceSheetList: React.FC = () => {
  const { register, handleSubmit, setValue, reset, watch, formState: { errors }, control } = useForm<any>();
  const { onSubmitCoa, branchSubData, coaDataAccount } = useCoa();
  const { dataBranch, dataBranchGroup, dataBranchSub, fetchDataList, fetchBranchGroupList, fetchSubDataList, loadingBranches, loadingBranchGroups, loadingSubBranches } = useBranches();
  const [actionLbl, setActionLbl] = useState<string>('');
  const [showForm, setShowForm] = useState<boolean>(false);
  // "As of" today, every branch the user may see (the server narrows non-Owners),
  // loaded on arrival like CHR's balance sheet instead of waiting for picks.
  const [asOf, setAsOf] = useState<Date | undefined>(() => dateOf(manilaToday()));
  const [branchSubId, setBranchSubId] = useState<string>('all');
  const [branchId, setBranchId] = useState<string>('all'); // Track selected branch
  const [branchGroupId, setBranchGroupId] = useState<string>('all'); // FA/FB/FC/FD, or 'all'
  const [optionsBranch, setOptionsBranch] = useState<Option[]>([]);
  const [optionsGroup, setOptionsGroup] = useState<Option[]>([]);
  const [optionsSubBranch, setOptionsSubBranch] = useState<Option[]>([]);

  const { balanceSheetData, fetchBalanceSheetData, loading } = useFinancialStatement();
  // The server narrows a non-Owner's sheet to their own branches even on "All".
  const isOwner = useStore(useAuthStore, (state) => state.user?.role?.code === 'OWN');
  const isScoped = !isOwner || branchGroupId !== 'all' || branchId !== 'all' || branchSubId !== 'all';

  const { elsewhereOf: ownerOf } = useOtherBranchAccounts(coaDataAccount, branchId, branchSubId, dataBranchSub);
  const elsewhereOf = (account: any) => ownerOf(account.number);

  const elsewhereCount = useMemo(() => {
    let count = 0;
    const walk = (rows?: any[]) => rows?.forEach((row) => {
      if (ownerOf(row.number)) count += 1;
      walk(row.subAccounts);
    });
    BS_SECTIONS.forEach(({ key }) => walk(balanceSheetData?.[key]));
    return count;
  }, [balanceSheetData, ownerOf]);

  // Opens on "All Main Branches" in the pickers too, so what is shown is what is picked.
  useEffect(() => {
    setValue('branch_id', 'all');
    setValue('branch_sub_id', 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch on arrival and whenever the day changes, IF a (sub-)branch scope is
  // chosen. Previously the date pickers only mutated state — the report kept
  // showing figures for the OLD range while the pickers displayed the new one.
  // A pick fetches at once, so it first cancels a date fetch still waiting with the old picks.
  const dateTimer = useRef<ReturnType<typeof setTimeout>>();
  const fetchNow = (...args: Parameters<typeof fetchBalanceSheetData>) => {
    clearTimeout(dateTimer.current);
    fetchBalanceSheetData(...args);
  };
  useEffect(() => {
    if (!branchSubId) return;
    dateTimer.current = setTimeout(() => fetchBalanceSheetData(asOf, branchSubId, branchId, branchGroupId), DATE_SETTLE_MS);
    return () => clearTimeout(dateTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asOf]);

  const handleShowForm = (lbl: string, showFrm: boolean) => {
    setShowForm(showFrm);
    setActionLbl(lbl);
  }

  const handleBranchSubChange = (branch_sub_id: string) => {
    setBranchSubId(branch_sub_id);
    // Pass the selected main branch so "All Sub-Branches" scopes to that
    // branch's sub-branches (previously it leaked company-wide figures).
    fetchNow(asOf, branch_sub_id, branchId, branchGroupId);
  };

  useEffect(()=>{
    if (dataBranch && Array.isArray(dataBranch)) {
      const dynaOpt: Option[] = dataBranch?.map(b => ({
        value: String(b.id),
        label: b.name, // assuming `name` is the key you want to use as label
      }));
      // "All" = every branch the Group picker allows: the whole company under
      // "All Groups", or one group's branches consolidated (how statements are
      // presented to management, Heidi 2026-12-12).
      const groupName = dataBranchGroup?.find(g => String(g.id) === branchGroupId)?.name;
      setOptionsBranch([
        { value: '', label: 'Select a Branch', hidden: true }, // retain the default "Select a branch" option
        { value: 'all', label: branchGroupId === 'all' ? 'All Main Branches' : `All Branches (${groupName ?? 'group'})` },
        ...dynaOpt,
      ]);
    }
  }, [dataBranch, branchGroupId, dataBranchGroup])

  // The four groups are static data — fetch them once when the screen mounts.
  useEffect(() => {
    fetchBranchGroupList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(()=>{
    if (dataBranchGroup && Array.isArray(dataBranchGroup)) {
      setOptionsGroup([
        { value: 'all', label: 'All Groups' },
        ...dataBranchGroup.map(g => ({ value: String(g.id), label: g.name })),
      ]);
    }
  }, [dataBranchGroup])

  useEffect(()=>{
    if (dataBranchSub && Array.isArray(dataBranchSub)) {
      const dynaOpt: Option[] = dataBranchSub?.map(bSub => ({
        value: String(bSub.id),
        label: bSub.name, // assuming `name` is the key you want to use as label
      }));
      setOptionsSubBranch([
        { value: '', label: 'Select a Sub Branch', hidden: true }, // retain the default "Select a branch" option
        { value: 'all', label: 'All Sub-Branches' }, // Add "All" option
        ...dynaOpt,
      ]);
    }
  }, [dataBranchSub])

  /**
   * Group (FA/FB/FC/FD) narrows the branches offered below and opens on that
   * group's "All Branches" total, so the sheet always shows what is picked and
   * never stays on a branch from another group.
   */
  const handleGroupChange = (branch_group_id: string) => {
    setBranchGroupId(branch_group_id);
    setValue('branch_id', 'all');
    setValue('branch_sub_id', 'all');
    setBranchId('all');
    setBranchSubId('all');
    fetchDataList('name_asc', branch_group_id === 'all' ? undefined : Number(branch_group_id));
    fetchNow(asOf, 'all', 'all', branch_group_id);
  };

  const handleBranchChange = (branch_id: string) => {
    setBranchId(branch_id);

    // If "all" is selected, auto-select "all" for sub-branch and fetch report
    if (branch_id === 'all') {
      setValue('branch_sub_id', 'all');
      setBranchSubId('all');
      fetchNow(asOf, 'all', 'all', branchGroupId);
    } else {
      // Reset sub-branch selection when changing to specific branch
      setValue('branch_sub_id', '');
      setBranchSubId('');

      if (branch_id && branch_id !== '') {
        // Fetch sub-branches for the selected branch
        fetchSubDataList('name_asc', Number(branch_id));
      }
    }
  };

  return (
    <div>
      <Card>
        {/* One card on the page, so no card title: it would only repeat the page title (Decision 3). */}
        <CardBody>
              <div className="no-print flex flex-wrap items-end gap-x-3 gap-y-4">
                {/* A balance sheet is a picture of one day: everything posted up to and including it. */}
                <div className="w-full sm:w-auto sm:flex-1">
                  <label htmlFor="bs-as-of" className="mb-1 block text-xs font-medium text-body dark:text-bodydark">As of</label>
                  <DatePicker
                    id="bs-as-of"
                    selected={asOf}
                    onChange={(date: Date | null) => setAsOf(date || undefined)}
                    placeholderText="As of date"
                    wrapperClassName="w-full"
                    className="h-12 md:h-11 w-full rounded-lg border border-field bg-white px-4 text-sm text-black placeholder:text-body focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white"
                  />
                </div>
                <div className="w-full sm:w-auto sm:flex-1">
                  <span id="bs-group-label" className="mb-1 block text-xs font-medium text-body dark:text-bodydark">Group</span>
                      <Controller
                        name="branch_group_id"
                        control={control}
                        defaultValue="all"
                        render={({ field }) => (
                          <ReactSelect
                            aria-label="Group"
                            {...field}
                            options={optionsGroup}
                            placeholder="Select a group..."
                            isLoading={loadingBranchGroups}
                            loadingMessage={() => 'Loading groups...'}
                            onChange={(selectedOption) => {
                              field.onChange(selectedOption?.value);
                              handleGroupChange(selectedOption?.value ?? 'all');
                            }}
                            value={optionsGroup.find(option => String(option.value) === String(field.value)) || null}
                          />
                        )}
                      />
                </div>
                <div className="w-full sm:w-auto sm:flex-1">
                  <span id="bs-branch-label" className="mb-1 block text-xs font-medium text-body dark:text-bodydark">Branch</span>
                      <Controller
                        name="branch_id"
                        control={control}
                        rules={{ required: 'Branch is required' }}
                        render={({ field }) => (
                          <ReactSelect
                            aria-label="Branch"
                            {...field}
                            options={optionsBranch}
                            placeholder="Select a branch..."
                            isLoading={loadingBranches}
                            loadingMessage={() => 'Loading branches...'}
                            onChange={(selectedOption) => {
                              field.onChange(selectedOption?.value);
                              handleBranchChange(selectedOption?.value ?? '');
                            }}
                            value={optionsBranch.find(option => String(option.value) === String(field.value)) || null}
                          />
                        )}
                      />
                </div>
                <div className="w-full sm:w-auto sm:flex-1">
                  <span id="bs-sub-label" className="mb-1 block text-xs font-medium text-body dark:text-bodydark">Sub-branch</span>
                      <Controller
                        name="branch_sub_id"
                        control={control}
                        rules={{ required: 'Sub Branch is required' }}
                        render={({ field }) => (
                          <ReactSelect
                            aria-label="Sub-branch"
                            {...field}
                            options={optionsSubBranch}
                            placeholder="Select a sub branch..."
                            isDisabled={branchId === 'all' || loadingSubBranches}
                            isLoading={loadingSubBranches}
                            loadingMessage={() => 'Loading sub-branches...'}
                            onChange={(selectedOption) => {
                              field.onChange(selectedOption?.value);
                              handleBranchSubChange(selectedOption?.value ?? '');
                            }}
                            value={optionsSubBranch.find(option => String(option.value) === String(field.value)) || null}
                            styles={{
                              control: (base, state) => ({
                                ...base,
                                cursor: state.isDisabled ? 'not-allowed' : 'default',
                                opacity: state.isDisabled ? 0.6 : 1,
                                backgroundColor: state.isDisabled ? '#f3f4f6' : base.backgroundColor
                              })
                            }}
                          />
                        )}
                      />
                </div>
              </div>

              {/* A branch or group sheet lists only its own accounts and those it posted to (2026-12-12). */}
              {isScoped && (
                <p className="mt-4 text-xs text-body dark:text-bodydark">
                  Only this selection&apos;s own accounts and the accounts it posted to are listed.
                </p>
              )}
              {!loading && <OtherBranchNote count={elsewhereCount} canOpen={isOwner} className="mt-2" />}
              <div className={`${rt.wrap} mt-4`}>
                {loading ? (
                  <SkeletonBlock rows={6} label="Loading balance sheet…" />
                ) : branchSubId && balanceSheetData !== undefined ? (
                  <table className={rt.table}>
                    <thead className={rt.thead}>
                      <tr>
                        <th className={`${rt.thPin} md:min-w-[280px] lg:min-w-[400px]`}>Account Name</th>
                        <th className={rt.th}>Account Number</th>
                        <th className={rt.thNum}>Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {BS_SECTIONS.map(({ title, key, totalLabel, totalKey, rule }) => (
                        <React.Fragment key={key}>
                          <tr>
                            <td colSpan={3} className={rt.groupPin}>{title}</td>
                          </tr>
                          {balanceSheetData?.[key]?.map((item: any) => (
                            <React.Fragment key={item.number}>
                              <AccountRow account={item} level={0} elsewhere={elsewhereOf(item)} canOpen={isOwner} />
                              {item.subAccounts?.map((child: any) => (
                                <React.Fragment key={child.number}>
                                  <AccountRow account={child} level={1} elsewhere={elsewhereOf(child)} canOpen={isOwner} />
                                  {child.subAccounts?.map((grandChild: any) => (
                                    <AccountRow key={grandChild.number} account={grandChild} level={2} elsewhere={elsewhereOf(grandChild)} canOpen={isOwner} />
                                  ))}
                                </React.Fragment>
                              ))}
                            </React.Fragment>
                          ))}
                          <tr className={rt[rule]}>
                            <td className={rt.tdPin}>{totalLabel}</td>
                            <td className={rt.td}></td>
                            <td className={rt.tdNum}>{formatCurrency(balanceSheetData[totalKey])}</td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-center text-body dark:text-bodydark py-8">
                    {branchSubId
                      ? <>No balance sheet to show. Choose the &ldquo;as of&rdquo; date and a branch above.</>
                      : <>Now pick a sub-branch, or &ldquo;All Sub-Branches&rdquo;, to see this branch&apos;s balance sheet.</>}
                  </p>
                )}
              </div>
        </CardBody>
      </Card>
    </div>
  );
};

export default BalanceSheetList;