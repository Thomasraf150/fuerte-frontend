"use client"

import { useEffect, useState, useCallback } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import LoanProductsQueryMutations from '@/graphql/LoanProductsQueryMutations';
import { BorrLoanRowData, CollectionFormValues, OtherCollectionFormValues } from '@/utils/DataTypes';
import { toast } from '@/utils/notify';
import { useAuthStore } from "@/store";
import PaymentPostingQueryMutation from '@/graphql/PaymentPostingQueryMutation';
import { showConfirmationModal } from '@/components/ConfirmationModal';
import { useDeleteWithApproval } from '@/hooks/useDeleteWithApproval';
import { fetchWithRecache } from '@/utils/helper';
import { usePagination } from '@/hooks/usePagination';

const usePaymentPosting = () => {
  const { LOANS_LIST_QUERY, GET_LOAN_SCHEDULE, PROCESS_COLLECTION_PAYMENT, PROCESS_COLLECTION_OTHER_PAYMENT, PROCESS_REMOVE_POSTED_PAYMENT, POST_SEVERAL_INSTALLMENTS, REVERSE_POSTED_PAYMENTS } = PaymentPostingQueryMutation;

  const [loanScheduleList, setLoanScheduleList] = useState<BorrLoanRowData>();
  const [paymentLoading, setPaymentLoading] = useState<boolean>(false);

  // Create pagination wrapper function following established pattern
  const fetchLoansForPagination = useCallback(async (first: number, page: number, search?: string) => {
    const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: LOANS_LIST_QUERY,
        variables: {
          first,
          page,
          ...(search && { search }),
          borrower_id: 0, // Default to 0 for all borrowers - can be enhanced later
          orderBy: [{ column: "id", order: 'DESC' }]
        },
      }),
    });

    return {
      data: response.data.getLoanListPymntPosting.data,
      paginatorInfo: response.data.getLoanListPymntPosting.paginatorInfo
    };
  }, [LOANS_LIST_QUERY]);

  // Use pagination hook for server-side pagination
  const {
    data: dataLoans,
    loading: loansLoading,
    pagination,
    searchQuery,
    goToPage,
    changePageSize,
    setSearchQuery,
    refresh,
    error: loansError,
  } = usePagination<BorrLoanRowData>({
    fetchFunction: fetchLoansForPagination,
    config: { initialPageSize: 20 }
  });

  // Legacy function for backward compatibility (deprecated - uses refresh instead)
  const fetchLoans = useCallback(async (first: number, page: number, borrower_id: number) => {
    // This is kept for backward compatibility but should not be used with large datasets
    // The component should use the pagination approach instead
    console.warn('fetchLoans with large datasets is deprecated. Use pagination approach instead.');
    await refresh();
  }, [refresh]);
  
  const fetchLoanSchedule = async (loan_id: string) => {
    let variables: { input: any } = {
      input : { loan_id: loan_id }
    };

    const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: GET_LOAN_SCHEDULE,
        variables
      }),
    });

    // const result = await response.json();
    setLoanScheduleList(response.data.getLoanSchedule);
  };

  const onSubmitCollectionPayment = async (data: CollectionFormValues, loan_id: string) => {
    setPaymentLoading(true);
    try {
      const storedAuthStore = localStorage.getItem('authStore') ?? '{}';
      const userData = JSON.parse(storedAuthStore)['state'];

      let variables: { input: any } = {
        input: {
          user_id: String(userData?.user?.id),
          loan_schedule_id: data.loan_schedule_id,
          loan_udi_schedule_id: data.loan_udi_schedule_id,
          collection: data.collection || "0.00",
          penalty: data.penalty,
          bank_charge: data.bank_charge,
          ap_refund: data.ap_refund,
          interest: data.interest,
          ua_sp: data.ua_sp,
          commission_fee: data.commission_fee,
          collection_date: data.collection_date,
        }
      };

      const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          query: PROCESS_COLLECTION_PAYMENT,
          variables,
        }),
      });

      // Handle GraphQL errors
      if (response.errors) {
        toast.error(response.errors[0].message);
        return { success: false, error: response.errors[0].message };
      }

      // Check mutation response status
      const result = response.data?.paymentPosting;
      if (!result?.status) {
        toast.error(result?.message || 'Payment failed');
        return { success: false, error: result?.message };
      }

      toast.success('Payment Entry Saved!');
      await fetchLoanSchedule(loan_id);
      return { success: true, data: result };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error occurred';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setPaymentLoading(false);
    }
  };

  const submitReversePayment = useDeleteWithApproval<{ loan_schedule_id: string; user_id: string }>({
    mutation: PROCESS_REMOVE_POSTED_PAYMENT,
    responseKey: 'deletePostedPayment',
    promptTitle: 'Reverse this payment?',
    promptText:
      'Reversal is permanent and will reverse all accounting entries for this payment. This action is logged in the approvals history.',
    buildVariables: (args, reason) => ({
      input: {
        user_id: args.user_id,
        loan_schedule_id: args.loan_schedule_id,
        ...(reason ? { reason } : {}),
      },
    }),
    errorLabel: 'Reversal failed',
  });

  const fnReversePayment = async (data: any, loan_id: string) => {
    const userData = (() => {
      try { return JSON.parse(localStorage.getItem('authStore') ?? '{}')['state']; }
      catch { return null; }
    })();

    setPaymentLoading(true);
    try {
      await submitReversePayment(
        {
          loan_schedule_id: String(data.id),
          user_id: String(userData?.user?.id),
        },
        { onImmediateSuccess: () => fetchLoanSchedule(loan_id) }
      );
      return { success: true };
    } finally {
      setPaymentLoading(false);
    }
  };

  const onSubmitOthCollectionPayment = async (data: OtherCollectionFormValues, loan_id: string) => {
    setPaymentLoading(true);
    try {
      const storedAuthStore = localStorage.getItem('authStore') ?? '{}';
      const userData = JSON.parse(storedAuthStore)['state'];

      let variables: { input: any } = {
        input: {
          user_id: String(userData?.user?.id),
          loan_schedule_id: data.loan_schedule_id,
          loan_udi_schedule_id: data.loan_udi_schedule_id,
          collection: data.collection || "0.00",
          penalty: data.penalty,
          bank_charge: data.bank_charge,
          ap_refund: data.ap_refund,
          interest: data.interest,
          commission_fee: data.commission_fee,
          collection_date: data.collection_date,
          advanced_payment: data.advanced_payment || "0.00",
          payment_ua_sp: data.payment_ua_sp || "0.00",
          penalty_ua_sp: data.penalty_ua_sp || "0.00"
        }
      };

      const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          query: PROCESS_COLLECTION_OTHER_PAYMENT,
          variables,
        }),
      });

      // Handle GraphQL errors
      if (response.errors) {
        toast.error(response.errors[0].message);
        return { success: false, error: response.errors[0].message };
      }

      // Check mutation response status
      const result = response.data?.otherPaymentPosting;
      if (!result?.status) {
        toast.error(result?.message || 'Payment failed');
        return { success: false, error: result?.message };
      }

      toast.success('Payment Entry Saved!');
      await fetchLoanSchedule(loan_id);
      return { success: true, data: result };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error occurred';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setPaymentLoading(false);
    }
  };

  /**
   * Pay several (2026-12-14): post the ticked installments, oldest first, all or nothing. The server
   * re-checks every rule and names the signed-in user as the poster (no user_id is sent).
   * payAhead (2026-12-16): staff included installments that are not due yet; without it the server
   * refuses them. Sent only when true, so the field's absence always means "none".
   */
  const onPostSeveral = async (loan_id: string, loan_schedule_ids: string[], collection_date: string, payAhead = false) => {
    setPaymentLoading(true);
    try {
      const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: POST_SEVERAL_INSTALLMENTS,
          variables: { input: { loan_id, loan_schedule_ids, collection_date, ...(payAhead ? { pay_ahead: true } : {}) } },
        }),
      });

      if (response.errors) {
        toast.error(response.errors[0].message);
        return { success: false, error: response.errors[0].message };
      }

      const result = response.data?.postSeveralInstallments;
      if (!result?.status) {
        toast.error(result?.message || 'The payments could not be posted.');
        return { success: false, error: result?.message };
      }

      toast.success(result.message);
      await fetchLoanSchedule(loan_id);
      return { success: true, data: result };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error occurred';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setPaymentLoading(false);
    }
  };

  /**
   * Reverse several (2026-12-16): reverse the ticked installments with one reason, all or nothing.
   * No toast: the review dialog shows a refusal in place (and keeps the ticks), the page shows the
   * result. The schedule is fetched again before this returns, so the summary is already current.
   */
  const onReverseSeveral = async (loan_id: string, loan_schedule_ids: string[], reason: string) => {
    setPaymentLoading(true);
    try {
      const response = await fetchWithRecache(`${process.env.NEXT_PUBLIC_API_GRAPHQL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: REVERSE_POSTED_PAYMENTS,
          variables: { input: { loan_id, loan_schedule_ids, reason } },
        }),
      });

      if (response.errors) {
        return { success: false, error: String(response.errors[0]?.message ?? 'The payments could not be reversed.') };
      }
      const result = response.data?.reversePostedPayments;
      if (!result?.status) {
        return { success: false, error: String(result?.message || 'The payments could not be reversed.') };
      }

      // The reversal is committed: a failed refetch must not read as a refusal (a retry would then
      // be refused with "no payment to reverse"). The note still shows; a reload brings the figures.
      try {
        await fetchLoanSchedule(loan_id);
      } catch (refetchError) {
        console.error('Reverse several: schedule refetch failed after reversing', { loan_id, refetchError });
      }
      return { success: true, data: result as { message: string; reversed: number } };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Network error occurred' };
    } finally {
      setPaymentLoading(false);
    }
  };

   // Fetch data on component mount if id exists
  useEffect(() => {
  }, []);

  return {
    // New pagination functionality
    dataLoans,
    loansLoading,
    loansError,
    refresh,
    paymentLoading,
    serverSidePaginationProps: {
      totalRecords: pagination.totalRecords,
      currentPage: pagination.currentPage,
      pageSize: pagination.pageSize,
      totalPages: pagination.totalPages,
      hasNextPage: pagination.hasNextPage,
      hasPreviousPage: pagination.hasPreviousPage,
      onPageChange: goToPage,
      onPageSizeChange: changePageSize,
      searchQuery,
      onSearchChange: setSearchQuery,
      pageSizeOptions: [10, 20, 50, 100],
      searchPlaceholder: "Search payment posting..."
    },

    // Legacy compatibility (deprecated but maintained for existing code)
    loading: loansLoading, // Map to new loading state
    loanData: dataLoans, // Map to new data state
    fetchLoans, // Deprecated function that now uses refresh

    // Existing functionality (unchanged)
    onSubmitCollectionPayment,
    fetchLoanSchedule,
    loanScheduleList,
    onSubmitOthCollectionPayment,
    fnReversePayment,
    onPostSeveral,
    onReverseSeveral
  };
};

export default usePaymentPosting;