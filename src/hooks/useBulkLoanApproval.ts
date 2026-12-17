"use client";

import { useState } from 'react';
import { graphqlFetch } from '@/utils/graphqlFetch';
import type { LoanPlan } from '@/app/loans-list/components/BulkApprove/schedulePlan';

/**
 * Approve the ticked For Approval loans in one request (audit 2026-12-16, item 16a). All or nothing:
 * the server runs each loan through single approve and saves none if one is refused. Sent once,
 * never retried (graphqlFetch, not fetchWithRecache): a retry after a lost answer would read as
 * "no longer For Approval".
 */
export const BULK_APPROVE_MAX = 50;

const APPROVE_LOANS = `mutation ApproveLoansBySchedule($loans: [BulkLoanScheduleInput!]!) {
  approveLoansBySchedule(loans: $loans) { success message approved failed_loan_id }
}`;

export interface BulkApproveResult {
  success: boolean;
  message: string;
  approved: number;
  failed_loan_id: number | null;
}

export function useBulkLoanApproval() {
  const [approving, setApproving] = useState(false);

  /** Sends exactly the dates the review showed (`plan`), in the order ticked. */
  const approve = async (plan: LoanPlan[]): Promise<BulkApproveResult> => {
    setApproving(true);
    try {
      const res = await graphqlFetch<{ approveLoansBySchedule: BulkApproveResult }>(APPROVE_LOANS, {
        loans: plan.map((p) => ({ loan_id: String(p.loan.id), selectedDate: p.dates })),
      });
      const data = res.data?.approveLoansBySchedule;
      if (res.errors?.length || !data) {
        return { success: false, message: res.errors?.[0]?.message ?? 'The server sent no answer. Nothing was approved.', approved: 0, failed_loan_id: null };
      }
      return data;
    } catch (e) {
      console.error('[useBulkLoanApproval] request failed', { count: plan.length, error: e instanceof Error ? e.message : String(e) });
      return { success: false, message: 'Cannot reach the server. Check the list before trying again.', approved: 0, failed_loan_id: null };
    } finally {
      setApproving(false);
    }
  };

  return { approve, approving };
}
