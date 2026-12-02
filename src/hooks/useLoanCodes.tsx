"use client"

import { useEffect, useState, useCallback } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import LoanCodeQueryMutations from '@/graphql/LoanCodeQueryMutations';
import LoanClientsQueryMutations from '@/graphql/LoanClientsQueryMutations';
import { DataRowLoanCodes, DataFormLoanCodes, DataRowClientList, DataRowLoanTypeList } from '@/utils/DataTypes';
import { toast } from '@/utils/notify';
import { graphqlFetch } from '@/utils/graphqlFetch';
import { usePagination } from './usePagination';
import { MAX_DROPDOWN_SIZE } from '@/constants/pagination';

/**
 * Every live loan code, newest first, for a dropdown. The hook below pages them 20 at a time for
 * the list; a dropdown that held only that page offered the newest 20 of 582 (2026-10-13), and
 * getLoanCodes returns at most MAX_DROPDOWN_SIZE (200) a page, so this reads page 1 to learn how
 * many pages there are, then the rest together. Throws if any page fails: a partial list would
 * silently open a product whose code is missing as blank.
 */
export async function fetchAllLoanCodes(): Promise<DataRowLoanCodes[]> {
  const fetchPage = async (page: number) => {
    const result = await graphqlFetch(LoanCodeQueryMutations.GET_LOAN_CODE_QUERY, {
      first: MAX_DROPDOWN_SIZE,
      page,
      orderBy: [{ column: 'id', order: 'DESC' }],
    });
    const codes = result.data?.getLoanCodes;
    if (result.errors?.length || !codes) {
      throw new Error(result.errors?.[0]?.message ?? `getLoanCodes page ${page} returned no data`);
    }
    return codes as { data: DataRowLoanCodes[]; paginatorInfo?: { lastPage?: number } };
  };

  const first = await fetchPage(1);
  const lastPage = first.paginatorInfo?.lastPage ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, lastPage - 1) }, (_, i) => fetchPage(i + 2)));
  return [first, ...rest].flatMap((page) => page.data);
}

const useLoanCodes = () => {
  const { GET_LOAN_CODE_QUERY, GET_LOAN_TYPE_QUERY, SAVE_LOAN_CODE_MUTATION, UPDATE_LOAN_CODE_MUTATION } = LoanCodeQueryMutations;
  const { GET_LOAN_CLIENT_QUERY } = LoanClientsQueryMutations;
  const [loanCodeLoading, setLoanCodeLoading] = useState<boolean>(false);

  // Wrapper function to adapt existing API for usePagination hook
  const fetchLoanCodesForPagination = useCallback(async (
    first: number,
    page: number,
    search?: string
  ) => {
    const result = await graphqlFetch(GET_LOAN_CODE_QUERY, {
      first,
      page,
      ...(search && { search }), // Add search parameter if provided
      orderBy: [{ column: "id", order: 'DESC' }],
    });

    // Return the expected format for usePagination
    return {
      data: result.data.getLoanCodes.data,
      paginatorInfo: result.data.getLoanCodes.paginatorInfo || {
        total: result.data.getLoanCodes.data.length,
        currentPage: page,
        lastPage: 1,
        hasMorePages: false,
      }
    };
  }, [GET_LOAN_CODE_QUERY]);

  // Use the new pagination hook
  const {
    data: dataLoanCodes,
    loading: loanCodesLoading,
    error: loanCodesError,
    pagination,
    searchQuery,
    goToPage,
    changePageSize,
    setSearchQuery,
    refresh,
    canGoNext,
    canGoPrevious,
  } = usePagination<DataRowLoanCodes>({
    fetchFunction: fetchLoanCodesForPagination,
    config: {
      initialPageSize: 20,
    },
  });

  // Legacy fetchLoanCodes function for backward compatibility
  const fetchLoanCodes = useCallback(async (orderBy = 'id_desc') => {
    const result = await fetchLoanCodesForPagination(20, 1);
    // This maintains the old behavior for any existing code that still uses it
    return result;
  }, [fetchLoanCodesForPagination]);

  // Legacy state for backward compatibility
  const [dataClients, setDataClients] = useState<DataRowClientList[]>([]);
  const [dataType, setDataType] = useState<DataRowLoanTypeList[]>([]);
  const fetchLoanClients = async (orderBy = 'id_desc') => {
    try {
      const result = await graphqlFetch(GET_LOAN_CLIENT_QUERY, {
        first: MAX_DROPDOWN_SIZE, // Max allowed for dropdown queries
        page: 1,
        orderBy: [{ column: "id", order: orderBy.includes('desc') ? 'DESC' : 'ASC' }],
      });

      // Check for GraphQL errors
      if (result.errors) {
        console.error('Error fetching loan clients:', result.errors);
        setDataClients([]);
        return;
      }

      // Check if response has the expected structure
      if (result.data && result.data.getLoanClient && result.data.getLoanClient.data) {
        setDataClients(result.data.getLoanClient.data);
      } else {
        console.error('Unexpected response structure for loan clients:', result);
        setDataClients([]);
      }
    } catch (error) {
      console.error('Error fetching loan clients:', error);
      setDataClients([]);
    }
  };
  
  const fetchLoanTypes = async (orderBy = 'id_desc') => {
    const result = await graphqlFetch(GET_LOAN_TYPE_QUERY, { orderBy });
    setDataType(result.data.getLoanTypes);
  };

  const onSubmitLoanCode = async (data: DataFormLoanCodes) => {
    setLoanCodeLoading(true);
    try {
      // No user_id: the server records the signed-in account (2026-12-02). Read from localStorage
      // it was empty whenever another tab's session-expired had cleared it.
      let mutation;
      let variables: { input: any } = {
        input: {
          code: data.code,
          description: data.description,
          loan_client_id: Number(data.loan_client_id),
          loan_type_id: Number(data.loan_type_id),
        },
      };

      if (data.id) {
        mutation = UPDATE_LOAN_CODE_MUTATION;
        variables.input.id = data.id;
      } else {
        mutation = SAVE_LOAN_CODE_MUTATION;
      }

      const result = await graphqlFetch(mutation, variables);

      // Handle GraphQL errors
      if (result.errors) {
        toast.error(result.errors[0].message);
        return { success: false, error: result.errors[0].message };
      }

      // Check for successful creation/update
      if (result.data?.createLoanCode || result.data?.updateLoanCode) {
        const responseData = result.data.createLoanCode || result.data.updateLoanCode;
        toast.success("Loan code saved successfully!");
        fetchLoanCodes();
        return { success: true, data: responseData };
      }

      toast.success("Loan code saved successfully!");
      fetchLoanCodes();
      return { success: true };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error occurred';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoanCodeLoading(false);
    }
  };

   // Fetch data on component mount if id exists
  useEffect(() => {
    fetchLoanCodes()
    fetchLoanClients()
    fetchLoanTypes()
  }, []);

  return {
    // Legacy API for backward compatibility
    data: dataLoanCodes,
    loading: loanCodesLoading,
    dataClients,
    onSubmitLoanCode,
    dataType,
    fetchLoanCodes,
    loanCodeLoading,

    // New pagination functionality
    dataLoanCodes,
    loanCodesLoading,
    loanCodesError,
    refresh,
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
    },
  };
};

export default useLoanCodes;