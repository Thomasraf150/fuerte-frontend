"use client";

import '@/css/print.css';
import ErrorAlert from '@/components/ErrorAlert';
import Button from '@/components/Button';
import { Printer } from 'react-feather';
import React, { useEffect, useState } from "react";
import useAccountingDashboard from "@/hooks/useAccountingDashboard";
import NrUdiSummary from "@/components/Dashboard/components/NrUdiSummary";
import NrUdiTrendChart from "@/components/Dashboard/components/NrUdiTrendChart";
import SubBranchBreakdownTable from "@/components/Dashboard/components/SubBranchBreakdownTable";
import DateRangePicker from "@/components/FormElements/DatePicker/DateRangePicker";
import { PeriodOption } from "@/types/dashboard";
import { useAuthStore } from "@/store";
import BranchQueryMutations from "@/graphql/BranchQueryMutation";
import { graphqlFetch } from "@/utils/graphqlFetch";
import ReactSelect from "@/components/ReactSelect";
import { SelectOption } from "@/utils/DataTypes";

// "" means "no branch filter" — a real option so the control never renders blank.
const ALL_BRANCHES_OPTION: SelectOption = { value: "", label: "All Branches" };

interface Branch {
  id: number;
  name: string;
}

const AcctDefaultPage: React.FC = () => {
  const {
    data,
    loading,
    error,
    period,
    setPeriod,
    selectedBranchId,
    setSelectedBranchId,
    refetch,
    isAdmin,
    customStartDate,
    customEndDate,
    setCustomDateRange,
  } = useAccountingDashboard();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  // Offer the branch filter to anyone who can actually reach more than one
  // sub-branch, not just Owner. GROUP_ADMIN and BRANCH_ADMIN were shown a bare
  // 'Viewing: All Branches' with no control to narrow it.
  const [canPickBranch, setCanPickBranch] = useState(false);

  // "" means no branch filter; kept as a real option so the control never blanks.
  const branchOptions: SelectOption[] = React.useMemo(
    () => [ALL_BRANCHES_OPTION, ...branches.map((b) => ({ value: String(b.id), label: b.name }))],
    [branches],
  );

  useEffect(() => {
    const { user } = useAuthStore.getState() as any;
    setIsOwner(user?.role?.code === 'OWN');
    const assigned = Array.isArray(user?.assignedBranchSubIds) ? user.assignedBranchSubIds : [];
    setCanPickBranch(user?.role?.code === 'OWN' || assigned.length > 1);
  }, []);

  // Fetch branches for admin dropdown
  useEffect(() => {
    const fetchBranches = async () => {
      if (!canPickBranch) return;

      setBranchesLoading(true);

      try {
        const result = await graphqlFetch(
          BranchQueryMutations.GET_BRANCH_QUERY,
          { orderBy: "name_asc" },
        );
        if (result.data?.getBranch) {
          const activeBranches = result.data.getBranch.filter(
            (b: any) => !b.is_deleted
          );
          setBranches(activeBranches);
        }
      } catch (err) {
        console.error("Failed to fetch branches:", err);
      } finally {
        setBranchesLoading(false);
      }
    };

    fetchBranches();
  }, [canPickBranch]);

  const periodOptions: { value: PeriodOption; label: string }[] = [
    { value: "1month", label: "Last 1 Month" },
    { value: "3months", label: "Last 3 Months" },
    { value: "6months", label: "Last 6 Months" },
    { value: "12months", label: "Last 12 Months" },
    { value: "custom", label: "Custom Range" },
  ];

  // Set at the moment of printing (button or Ctrl+P), so the paper shows when it was printed.
  const [printedAt, setPrintedAt] = useState("");

  // Paper is always light: dark mode's white text would print on white paper (browsers
  // drop background colours by default). Restored once the print dialog closes. The class
  // lives on <body>, where useColorMode puts it, not on <html>.
  useEffect(() => {
    let wasDark = false;
    const before = () => {
      setPrintedAt(new Date().toLocaleString("en-PH"));
      // A second beforeprint (before afterprint) must not forget that the page was dark.
      if (document.body.classList.contains("dark")) {
        wasDark = true;
        document.body.classList.remove("dark");
      }
    };
    const after = () => {
      if (wasDark) document.body.classList.add("dark");
      wasDark = false;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const periodLabel =
    period === "custom"
      ? customStartDate && customEndDate
        ? `${customStartDate} to ${customEndDate}`
        : "Custom range (no dates picked)"
      : periodOptions.find((o) => o.value === period)?.label ?? "";

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <ErrorAlert title="The dashboard didn't load." detail={error} onRetry={refetch} />
      </div>
    );
  }

  return (
    <>
      {/* Header with Branch Info and Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-black dark:text-white">
            Viewing: {data?.viewing_branch?.branch_name || "Loading..."}
          </h2>
          {/* The filters are hidden on paper, so the printout names its own period. */}
          <p className="hidden text-sm print:block">
            Period: {periodLabel} · Printed {printedAt}
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-3">
          {/* Period Selector */}
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodOption)}
            aria-label="Period" className="h-12 md:h-11 w-full sm:w-auto rounded-lg border border-field bg-white px-4 text-sm text-black placeholder:text-body focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:border-field-dark dark:bg-form-input dark:text-white"
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          {/* Custom Date Range Picker */}
          {period === "custom" && (
            <DateRangePicker
              startDate={customStartDate}
              endDate={customEndDate}
              onChange={setCustomDateRange}
            />
          )}

          {/* Branch Selector (Owner Only) */}
          {canPickBranch && (
            <div className="w-full min-w-[200px] sm:w-auto">
              <ReactSelect
                aria-label="Filter by branch"
                options={branchOptions}
                value={
                  branchOptions.find(
                    (o) => o.value === String(selectedBranchId ?? "")
                  ) ?? ALL_BRANCHES_OPTION
                }
                onChange={(option) =>
                  setSelectedBranchId(option?.value ? parseInt(option.value) : null)
                }
                placeholder="All Branches"
                isDisabled={branchesLoading}
                isLoading={branchesLoading}
                loadingMessage={() => "Loading branches..."}
                menuPortalTarget={typeof document !== "undefined" ? document.body : null}
              />
            </div>
          )}

          {/* Browser print of what is on screen; print.css hides the shell and these filters. */}
          <Button
            onClick={() => window.print()}
            disabled={loading || !data}
            className="w-full sm:w-auto"
          >
            <Printer size={18} aria-hidden="true" />
            Print
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {data?.summary ? (
        <NrUdiSummary summary={data.summary} previous={data.previous} loading={loading} isOwner={isOwner} />
      ) : (
        <NrUdiSummary
          summary={{
            total_nr: "0",
            total_udi: "0",
            total_outstanding: "0",
            total_cash_out: "0",
            active_loan_count: "0",
            nr_change_percent: "0",
            udi_change_percent: "0",
            loan_count_change_percent: "0",
            outstanding_change_percent: "0",
            cash_out_change_percent: "0",
          }}
          loading={loading}
          isOwner={isOwner}
        />
      )}

      {/* Charts and Tables */}
      {isOwner ? (
        <div className="mt-4 grid grid-cols-12 gap-4 md:mt-6 md:gap-6 2xl:mt-7.5 2xl:gap-7.5">
          <NrUdiTrendChart trend={data?.trend || []} loading={loading} />
          <SubBranchBreakdownTable
            breakdown={data?.sub_branch_breakdown || []}
            loading={loading}
            isOwner={isOwner}
          />
        </div>
      ) : (
        <div className="mt-4">
          <SubBranchBreakdownTable
            breakdown={data?.sub_branch_breakdown || []}
            loading={loading}
            fullWidth
            isOwner={isOwner}
          />
        </div>
      )}
    </>
  );
};

export default AcctDefaultPage;
