"use client";

import Button from '@/components/Button';
import { Card, CardBody, CardHeader } from '@/components/Card';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import useFinancialStatement, { IncomeStatementRow, IncomeStatementByBranchRow, BreakdownData } from '@/hooks/useFinancialStatement';
import ReactSelect from '@/components/ReactSelect';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import '../styles.css';
import { SkeletonBlock } from '@/components/LoadingStates';
import useBranches from '@/hooks/useBranches';
import { buildSelectOptions } from '@/utils/buildSelectOptions';
import { Printer } from 'react-feather';
import { presetDates } from '@/utils/reportPeriod';
import Decimal from 'decimal.js';
import IncomeStatementTable from './IncomeStatementTable';
import IncomeStatementBySubBranch from './IncomeStatementBySubBranch';
import useCoa from '@/hooks/useCoa';
import { OtherBranchNote, useOtherBranchAccounts } from '@/components/OtherBranchTag';
import {
  calculateMonthlyTotals,
  calculateVarianceTotal,
  extractMonthKeys,
  DecimalValue,
} from '../utils/incomeStatementCalculations';

// Typing a date fires a change per keystroke; wait for a pause before asking the server.
const DATE_SETTLE_MS = 400;

interface Option {
  value: string;
  label: string;
  hidden?: boolean;
}

interface IncomeStatementFormData {
  branch_group_id: string;
  branch_id: string;
  branch_sub_id: string;
}

const IncomeStatementList: React.FC = () => {
  const { setValue, control } = useForm<IncomeStatementFormData>();
  const { dataBranch, dataBranchGroup, dataBranchSub, fetchDataList, fetchBranchGroupList, fetchSubDataList, loadingBranches, loadingBranchGroups, loadingSubBranches } = useBranches();

  const {
    // Aggregated data
    isInterestIncomeData,
    isOtherRevenueData,
    directFinancingData,
    otherIncomeExpenseData,
    lessExpenseData,
    incomeTaxData,
    // Breakdown data (consolidated)
    showBreakdown,
    setShowBreakdown,
    breakdownByBranch,
    // Functions
    fetchStatementData,
    fetchStatementDataWithBreakdown,
    clearBreakdownData,
    printIncomeStatement,
    // Loading states
    loading,
    printLoading
  } = useFinancialStatement();
  // The statement compares the Start month with the End month (the server keeps only
  // year-month). It opens on last month against this month to date, every branch,
  // as CHR's does, instead of waiting for three picks.
  const [startDate, setStartDate] = useState<Date | undefined>(() => presetDates('lastMonth').start);
  const [endDate, setEndDate] = useState<Date | undefined>(() => presetDates('monthToDate').end);
  const [branchSubId, setBranchSubId] = useState<string>('all');
  const [branchId, setBranchId] = useState<string>('all'); // Track selected branch
  const [branchGroupId, setBranchGroupId] = useState<string>('all'); // FA/FB/FC/FD, or 'all'
  // The pending date/pick fetch; the breakdown toggle cancels it, or it would land last with the old tick.
  const dateTimer = useRef<ReturnType<typeof setTimeout>>();

  const optionsGroup: Option[] = useMemo(
    () => [
      { value: 'all', label: 'All Groups' },
      ...(Array.isArray(dataBranchGroup)
        ? dataBranchGroup.map(g => ({ value: String(g.id), label: g.name }))
        : []),
    ],
    [dataBranchGroup]
  );
  const groupName = useMemo(
    () => (Array.isArray(dataBranchGroup) ? dataBranchGroup.find(g => String(g.id) === branchGroupId)?.name : undefined),
    [dataBranchGroup, branchGroupId]
  );
  const optionsBranch: Option[] = useMemo(
    () => buildSelectOptions(dataBranch, {
      placeholderLabel: 'Select a Branch',
      // "All" = every branch the Group picker allows: the whole company under
      // "All Groups", or one group's branches consolidated (how statements are
      // presented to management, Heidi 2026-12-12).
      allLabel: branchGroupId === 'all' ? 'All Main Branches' : `All Branches (${groupName ?? 'group'})`,
    }),
    [dataBranch, branchGroupId, groupName]
  );
  const optionsSubBranch: Option[] = useMemo(
    () => buildSelectOptions(dataBranchSub, { placeholderLabel: 'Select a Sub Branch', allLabel: 'All Sub-Branches' }),
    [dataBranchSub]
  );

  // The four groups are static data — fetch them once when the screen mounts.
  // The pickers open on "All Main Branches" to match the default scope above.
  useEffect(() => {
    fetchBranchGroupList();
    setValue('branch_id', 'all');
    setValue('branch_sub_id', 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Two-phase reveal: keeps spinner visible until browser has painted the hidden content.
  // Phase 1: loading=false → content renders hidden (opacity-0) → browser paints
  // Phase 2: useEffect fires (post-paint) → rAF → reveal (opacity-100)
  const [isRevealed, setIsRevealed] = useState<boolean>(true);

  useEffect(() => {
    if (loading) {
      setIsRevealed(false);
      return;
    }
    // loading just became false. Content is rendered hidden (opacity-0).
    // useEffect fires AFTER the browser has painted the hidden content.
    // Schedule reveal for next animation frame to ensure rasterization is complete.
    const frameId = requestAnimationFrame(() => setIsRevealed(true));
    return () => cancelAnimationFrame(frameId);
  }, [loading]);

  const showSpinner = loading || !isRevealed;

  const handleBranchSubChange = (branch_sub_id: string) => {
    setBranchSubId(branch_sub_id);

    // Clear breakdown data when changing branch selection
    if (branch_sub_id !== 'all') {
      setShowBreakdown(false);
      clearBreakdownData();
    }
    // The [.., branchSubId, ..] effect below fetches; fetching here too sent it twice.
  };

  /**
   * Handle breakdown toggle change.
   * Only available when "All Sub-Branches" is selected.
   */
  const handleBreakdownToggle = (enabled: boolean) => {
    clearTimeout(dateTimer.current);
    if (!startDate || !endDate) {
      return;
    }

    if (enabled) {
      // Fetch with breakdown data
      fetchStatementDataWithBreakdown(startDate, endDate, enabled, branchId, branchGroupId);
    } else {
      // Clear breakdown and use regular fetch
      clearBreakdownData();
      setShowBreakdown(false);
      fetchStatementData(startDate, endDate, branchSubId, branchId, branchGroupId);
    }
  };

  const handleEndDateChange = (date: Date | null) => {
    setEndDate(date || undefined);
    // fetchSummaryTixReport(startDate, endDate);
  };

  const handleStartDateChange = (date: Date | null) => {
    if (date) {
      setStartDate(date);
      // Reset end date if it's before the new start date
      if (endDate && date > endDate) {
        setEndDate(undefined);
      }
    } else {
      setStartDate(undefined);
    }
  };

  // Gold tags on other branches' accounts this branch posted to (Heidi, 2026-12-14).
  const { coaDataAccount } = useCoa();
  const { elsewhereOf, canOpen } = useOtherBranchAccounts(coaDataAccount, branchId, branchSubId, dataBranchSub);
  const elsewhereCount = useMemo(
    () => [isInterestIncomeData, isOtherRevenueData, lessExpenseData, directFinancingData, otherIncomeExpenseData, incomeTaxData]
      .reduce((n, rows) => n + (rows ?? []).filter((r) => elsewhereOf(r.acctnumber)).length, 0),
    [isInterestIncomeData, isOtherRevenueData, lessExpenseData, directFinancingData, otherIncomeExpenseData, incomeTaxData, elsewhereOf]
  );

  // Extract month keys from data using utility function
  const monthKeys = useMemo(() => extractMonthKeys(isInterestIncomeData), [isInterestIncomeData]);

  // Consolidated calculation of all section totals (monthly totals + variance totals)
  const sectionTotals = useMemo(() => {
    return {
      // Monthly totals per section
      intInc: calculateMonthlyTotals(isInterestIncomeData, monthKeys),
      othRevenue: calculateMonthlyTotals(isOtherRevenueData, monthKeys),
      directFin: calculateMonthlyTotals(directFinancingData, monthKeys),
      lessExpense: calculateMonthlyTotals(lessExpenseData, monthKeys),
      othIncExpense: calculateMonthlyTotals(otherIncomeExpenseData, monthKeys),
      incomeTax: calculateMonthlyTotals(incomeTaxData, monthKeys),
      // Variance totals per section
      varianceIntInc: calculateVarianceTotal(isInterestIncomeData),
      varianceOthRev: calculateVarianceTotal(isOtherRevenueData),
      varianceDirectFin: calculateVarianceTotal(directFinancingData),
      varianceOthIncExp: calculateVarianceTotal(otherIncomeExpenseData),
      varianceLessExp: calculateVarianceTotal(lessExpenseData),
      varianceIncTax: calculateVarianceTotal(incomeTaxData),
    };
  }, [isInterestIncomeData, isOtherRevenueData, directFinancingData, lessExpenseData, otherIncomeExpenseData, incomeTaxData, monthKeys]);

  // Auto-fetch data when dates or branch change (if all required fields are populated)
  // Waits for typing in a date box to settle, and keeps an open Sub-Branch Breakdown
  // in step with the new picks instead of leaving the old scope's breakdown on screen.
  useEffect(() => {
    if (!startDate || !endDate || !branchSubId) return;
    dateTimer.current = setTimeout(() => {
      if (showBreakdown && branchSubId === 'all') {
        fetchStatementDataWithBreakdown(startDate, endDate, true, branchId, branchGroupId);
      } else {
        fetchStatementData(startDate, endDate, branchSubId, branchId, branchGroupId);
      }
    }, DATE_SETTLE_MS);
    return () => clearTimeout(dateTimer.current);
    // Note: the fetchers and showBreakdown are excluded from deps: the fetchers are
    // recreated on each render, and the breakdown toggle fetches for itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, branchSubId, branchId, branchGroupId]);

  // Computed summary values for display (derived from sectionTotals)
  const computedTotals = useMemo(() => {
    const totalIncome: Record<string, DecimalValue> = {};
    const netIncomeBeforeOther: Record<string, DecimalValue> = {};
    const netIncomeBeforeTax: Record<string, DecimalValue> = {};
    const netIncomeAfterTax: Record<string, DecimalValue> = {};

    monthKeys.forEach((month) => {
      const intInc = sectionTotals.intInc[month] || new Decimal(0);
      const othRev = sectionTotals.othRevenue[month] || new Decimal(0);
      const directFin = sectionTotals.directFin[month] || new Decimal(0);
      const lessExp = sectionTotals.lessExpense[month] || new Decimal(0);
      const othIncExp = sectionTotals.othIncExpense[month] || new Decimal(0);
      const incTax = sectionTotals.incomeTax[month] || new Decimal(0);

      totalIncome[month] = intInc.plus(othRev);
      netIncomeBeforeOther[month] = intInc.plus(othRev).minus(lessExp).minus(directFin);
      netIncomeBeforeTax[month] = intInc.plus(othRev).minus(lessExp).minus(directFin).plus(othIncExp);
      netIncomeAfterTax[month] = intInc.plus(othRev).minus(lessExp).minus(directFin).plus(othIncExp).minus(incTax);
    });

    // Variance computations
    const totalIncomeVariance = sectionTotals.varianceIntInc.plus(sectionTotals.varianceOthRev);
    const netBeforeOtherVariance = sectionTotals.varianceIntInc.plus(sectionTotals.varianceOthRev).minus(sectionTotals.varianceLessExp).minus(sectionTotals.varianceDirectFin);
    const netBeforeTaxVariance = netBeforeOtherVariance.plus(sectionTotals.varianceOthIncExp);
    const netAfterTaxVariance = netBeforeTaxVariance.minus(sectionTotals.varianceIncTax);

    return {
      totalIncome,
      netIncomeBeforeOther,
      netIncomeBeforeTax,
      netIncomeAfterTax,
      totalIncomeVariance,
      netBeforeOtherVariance,
      netBeforeTaxVariance,
      netAfterTaxVariance,
    };
  }, [monthKeys, sectionTotals]);

  const handlePrint = async () => {
    if (!startDate || !endDate || !branchSubId) {
      alert('Please select date range and branch before printing');
      return;
    }
    // Pass showBreakdown state to include sub-branch breakdown in PDF
    await printIncomeStatement(startDate, endDate, branchSubId, showBreakdown, branchId, branchGroupId);
  };

  /**
   * Group (FA/FB/FC/FD) narrows the branches offered below and opens on that
   * group's "All Branches" total, so the statement always shows what is
   * picked and never stays on a branch from another group. The fetch runs
   * from the [.., branchGroupId] effect above.
   */
  const handleGroupChange = (branch_group_id: string) => {
    setBranchGroupId(branch_group_id);
    setValue('branch_id', 'all');
    setValue('branch_sub_id', 'all');
    setBranchId('all');
    setBranchSubId('all');
    setShowBreakdown(false);
    clearBreakdownData();
    fetchDataList('name_asc', branch_group_id === 'all' ? undefined : Number(branch_group_id));
  };

  const handleBranchChange = (branch_id: string) => {
    setBranchId(branch_id);

    // If "all" is selected, auto-select "all" for sub-branch
    // (the useEffect on [startDate, endDate, branchSubId] will trigger the fetch)
    if (branch_id === 'all') {
      setValue('branch_sub_id', 'all');
      setBranchSubId('all');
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
      <div className="max-w-12xl">
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-4">
            <Card className="no-print">
            <CardHeader title="Report Filters" />
            <CardBody>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Start Date */}
                <div className="flex flex-col relative z-50">
                  <label htmlFor="is-start-date" className="mb-1.5 block text-sm font-semibold text-black dark:text-white">Start Date</label>
                  <DatePicker
                    id="is-start-date"
                    wrapperClassName="w-full"
                    selected={startDate}
                    onChange={handleStartDateChange}
                    selectsStart
                    startDate={startDate}
                    endDate={endDate}
                    placeholderText="Select start date"
                    className="h-12 md:h-11 w-full rounded-lg border border-field bg-white px-4 text-sm text-black placeholder:text-body focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white"
                    popperPlacement="bottom-start"
                  />
                </div>

                {/* End Date */}
                <div className="flex flex-col relative z-50">
                  <label htmlFor="is-end-date" className="mb-1.5 block text-sm font-semibold text-black dark:text-white">End Date</label>
                  <DatePicker
                    id="is-end-date"
                    wrapperClassName="w-full"
                    selected={endDate}
                    onChange={handleEndDateChange}
                    selectsEnd
                    startDate={startDate}
                    endDate={endDate}
                    minDate={startDate}
                    placeholderText="Select end date"
                    className="h-12 md:h-11 w-full rounded-lg border border-field bg-white px-4 text-sm text-black placeholder:text-body focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white"
                    popperPlacement="bottom-start"
                  />
                </div>

                {/* Group Select — FA/FB/FC/FD; narrows the Branch list below */}
                <div className="flex flex-col">
                  <label className="mb-1.5 block text-sm font-semibold text-black dark:text-white">Group</label>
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
                        menuPortalTarget={document.body}
                        styles={{
                          menuPortal: (base) => ({ ...base, zIndex: 9999 })
                        }}
                      />
                    )}
                  />
                </div>

                {/* Branch Select */}
                <div className="flex flex-col">
                  <label className="mb-1.5 block text-sm font-semibold text-black dark:text-white">Branch</label>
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
                        menuPortalTarget={document.body}
                        styles={{
                          menuPortal: (base) => ({ ...base, zIndex: 9999 })
                        }}
                      />
                    )}
                  />
                </div>

                {/* Sub Branch Select */}
                <div className="flex flex-col">
                  <label className="mb-1.5 block text-sm font-semibold text-black dark:text-white">Sub Branch</label>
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
                        isDisabled={branchId === 'all'}
                        isLoading={loadingSubBranches}
                        loadingMessage={() => 'Loading sub-branches...'}
                        onChange={(selectedOption) => {
                          field.onChange(selectedOption?.value);
                          handleBranchSubChange(selectedOption?.value ?? '');
                        }}
                        value={optionsSubBranch.find(option => String(option.value) === String(field.value)) || null}
                        menuPortalTarget={document.body}
                        styles={{
                          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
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

              {/* Sub-Branch Breakdown Toggle - Only shown when "All Sub-Branches" is selected */}
              {branchSubId === 'all' && isInterestIncomeData && (
                <div className="mt-4 pt-4 border-t border-stroke dark:border-strokedark">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showBreakdown}
                      onChange={(e) => handleBreakdownToggle(e.target.checked)}
                      disabled={loading}
                      className="mr-3 h-5 w-5 rounded border-field bg-transparent accent-primary focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <span className="text-sm font-medium text-black dark:text-white">
                      Show Sub-Branch Breakdown
                    </span>
                    <span className="ml-2 text-xs text-body dark:text-bodydark">
                      (View income/expense breakdown by individual sub-branch)
                    </span>
                  </label>
                </div>
              )}
            </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Income Statement"
                actions={
                  <div className="no-print">
                    <Button variant="secondary"
                      type="button"
                      onClick={handlePrint}
                      disabled={printLoading || !startDate || !endDate || !branchSubId}>
                      <Printer size={18} />
                      {printLoading ? 'Generating PDF...' : 'Print Report'}
                    </Button>
                  </div>
                }
              />
              <CardBody className="overflow-x-auto">

              {/* Loading spinner */}
              {showSpinner && (
                <SkeletonBlock rows={6} label="Loading financial data..." />
              )}

              {/* Empty state - no filters selected */}
              {!showSpinner && (!startDate || !endDate || !branchSubId) && (
                <div className="flex flex-col items-center justify-center min-h-[300px] text-center">
                  <svg
                    className="w-16 h-16 text-body dark:text-body mb-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <h3 className="text-lg font-medium text-body dark:text-bodydark mb-2">
                    Select Report Filters
                  </h3>
                  <p className="text-sm text-body dark:text-body max-w-md">
                    Please select a <strong>start date</strong>, <strong>end date</strong>, and <strong>branch</strong> to generate the income statement report.
                  </p>
                </div>
              )}

              {/* Content - always rendered when data exists, hidden during loading */}
              {startDate && endDate && branchSubId && (
                <div
                  className={showSpinner
                    ? 'opacity-0 pointer-events-none'
                    : 'transition-opacity duration-150 opacity-100'
                  }
                  style={showSpinner ? { willChange: 'opacity' } : undefined}
                >

              {/* A branch or group statement lists only the accounts it posted to (2026-12-12). */}
              {(branchGroupId !== 'all' || branchId !== 'all' || branchSubId !== 'all') && (
                <p className="mb-3 text-xs text-body dark:text-bodydark">
                  Only accounts with entries from this selection in these months are listed.
                </p>
              )}
              <OtherBranchNote count={elsewhereCount} canOpen={canOpen} className="mb-3" />

              {/* ═══════════ MAIN SECTIONS (AGGREGATED) ═══════════ */}

              {/* Interest Income */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={isInterestIncomeData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.intInc}
                varianceTotal={sectionTotals.varianceIntInc}
                totalLabel="Total Interest Income"
                showHeader={true}
              />

              {/* Other Revenue */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={isOtherRevenueData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.othRevenue}
                varianceTotal={sectionTotals.varianceOthRev}
                totalLabel="Total Other Revenue"
                summaryRows={[
                  {
                    label: 'Total Income',
                    monthlyValues: computedTotals.totalIncome,
                    varianceValue: computedTotals.totalIncomeVariance,
                  },
                ]}
              />

              {/* Less Expense */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={lessExpenseData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.lessExpense}
                varianceTotal={sectionTotals.varianceLessExp}
                totalLabel="TOTAL EXPENSE"
              />

              {/* Direct Financing Cost */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={directFinancingData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.directFin}
                varianceTotal={sectionTotals.varianceDirectFin}
                totalLabel="Total Direct Financing"
                summaryRows={[
                  {
                    label: 'NET INCOME BEFORE OTHER INCOME',
                    monthlyValues: computedTotals.netIncomeBeforeOther,
                    varianceValue: computedTotals.netBeforeOtherVariance,
                  },
                ]}
              />

              {/* Other Income/Expense */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={otherIncomeExpenseData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.othIncExpense}
                varianceTotal={sectionTotals.varianceOthIncExp}
                totalLabel="Total"
                summaryRows={[
                  {
                    label: 'NET INCOME BEFORE INCOME TAX',
                    monthlyValues: computedTotals.netIncomeBeforeTax,
                    varianceValue: computedTotals.netBeforeTaxVariance,
                  },
                ]}
              />

              {/* Income Tax */}
              <IncomeStatementTable
                elsewhereOf={elsewhereOf}
                canOpen={canOpen}
                data={incomeTaxData}
                monthKeys={monthKeys}
                monthlyTotals={sectionTotals.incomeTax}
                varianceTotal={sectionTotals.varianceIncTax}
                totalLabel="Total Income Tax"
                summaryRows={[
                  {
                    label: 'NET INCOME AFTER TAX',
                    monthlyValues: computedTotals.netIncomeAfterTax,
                    varianceValue: computedTotals.netAfterTaxVariance,
                    emphasis: 'grand',
                  },
                ]}
              />

              {/* ═══════════ SUB-BRANCH BREAKDOWN SECTION ═══════════ */}
              {showBreakdown && branchSubId === 'all' && (
                <div className="mt-12 border-t border-black/70 pt-8 dark:border-bodydark">
                  {/* Section Title */}
                  <div className="mb-8">
                    <h2 className="font-display text-xl font-semibold text-black dark:text-white">
                      Sub-Branch Breakdown
                    </h2>
                    <p className="text-body dark:text-bodydark text-sm mt-1">
                      Detailed breakdown showing contributions from each sub-branch
                    </p>
                  </div>

                  <IncomeStatementBySubBranch
                    interestIncome={breakdownByBranch.interestIncome || []}
                    otherRevenues={breakdownByBranch.otherRevenues || []}
                    directFinancing={breakdownByBranch.directFinancing || []}
                    lessExpense={breakdownByBranch.lessExpense || []}
                    otherIncomeExpense={breakdownByBranch.otherIncomeExpense || []}
                    incomeTax={breakdownByBranch.incomeTax || []}
                    monthKeys={monthKeys}
                  />
                </div>
              )}

                </div>
              )}

              </CardBody>
            </Card>
          </div>

        </div>
      </div>
    </div>
  );
};

export default IncomeStatementList;