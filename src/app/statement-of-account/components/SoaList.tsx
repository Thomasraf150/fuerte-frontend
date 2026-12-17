"use client";

import React from 'react';
import { useRouter } from 'nextjs-toploader/app';
import CustomDatatable from '@/components/CustomDatatable';
import { Card, CardBody } from '@/components/Card';
import LoanPhoneRow from '@/components/LoanPhoneRow';
import soaListColumn from './SoaListColumn';
import { BorrLoanRowData } from '@/utils/DataTypes';
import useLoans from '@/hooks/useLoans';
import { Printer } from 'react-feather';
import Button from '@/components/Button';
import { BulkBar, SelectBox, selectColumn } from '@/components/BulkSelect';
import { useRowSelection } from '@/hooks/useRowSelection';
import { PRINT_BATCH_MAX, usePrintBatch } from '@/hooks/usePrintBatch';

const column = soaListColumn;

// Ticked loans, by id (what the single SOA print checks), for one merged PDF.
const idOf = (row: BorrLoanRowData): string => String(row.id);
const labelOf = (row: BorrLoanRowData): string =>
  `${row.loan_ref ?? `loan ${row.id}`} ${row.borrower ? `${row.borrower.lastname}, ${row.borrower.firstname}` : ''}`.trim();

const SoaList: React.FC = () => {
  const router = useRouter();
  const { dataLoans, loansLoading, serverSidePaginationProps } = useLoans();
  const ticked = useRowSelection<BorrLoanRowData>(idOf, PRINT_BATCH_MAX);
  const { print, printing } = usePrintBatch('statement-of-account');

  const printTicked = () => {
    const names = new Map(ticked.rows.map((row) => [idOf(row), labelOf(row)]));
    print(ticked.rows.map(idOf), (id) => names.get(id) ?? id);
  };

  // Navigate to the SOA detail (ledger) for the chosen loan.
  const handleRowClick = (data: BorrLoanRowData) => {
    router.push(`/statement-of-account/${data.id}`);
  };

  // Server-side search + pagination, but WITHOUT the Loans-List status/branch
  // filters (we omit onStatusFilterChange & the date/branch handlers so those
  // controls don't render on this page). This makes the SOA search behave like
  // the Borrowers/Loans search: server-side, case-insensitive, and able to find
  // ANY loan in the user's branch — not just the first (capped) page that the
  // old client-side filter could see.
  const soaSearchProps = {
    totalRecords: serverSidePaginationProps.totalRecords,
    currentPage: serverSidePaginationProps.currentPage,
    pageSize: serverSidePaginationProps.pageSize,
    totalPages: serverSidePaginationProps.totalPages,
    hasNextPage: serverSidePaginationProps.hasNextPage,
    hasPreviousPage: serverSidePaginationProps.hasPreviousPage,
    onPageChange: serverSidePaginationProps.onPageChange,
    onPageSizeChange: serverSidePaginationProps.onPageSizeChange,
    searchQuery: serverSidePaginationProps.searchQuery,
    onSearchChange: serverSidePaginationProps.onSearchChange,
    pageSizeOptions: serverSidePaginationProps.pageSizeOptions,
    enableSearch: true,
    searchPlaceholder: 'Search loan ref or borrower…',
  };

  return (
    <div>
      <div className="max-w-12xl">
        <div className="grid grid-cols-1 gap-4">
          <div className="">
            {/* One card on the page, so no card title: it would only repeat the page title (Decision 3). */}
            <Card>
              <CardBody>
                <CustomDatatable
                  apiLoading={loansLoading}
                  columns={[selectColumn(ticked, dataLoans ?? [], labelOf), ...column(handleRowClick)]}
                  onRowClicked={handleRowClick}
                  mobileRow={(row) => <LoanPhoneRow row={row} />}
                  mobileActions={(row) => (
                    <span className="inline-flex items-center gap-2 text-sm text-body dark:text-bodydark">
                      <SelectBox label={`Tick ${labelOf(row)} to print`} checked={ticked.isTicked(row)}
                        disabled={ticked.full && !ticked.isTicked(row)} onChange={() => ticked.toggle(row)} />
                      <span aria-hidden="true">Tick to print</span>
                    </span>
                  )}
                  data={dataLoans}
                  serverSidePagination={{ ...soaSearchProps, recordType: 'loan', recordTypePlural: 'loans' }}
                  enableCustomHeader={true}
                  title={''}
                />
                <BulkBar count={ticked.count} max={ticked.max} noun={['statement', 'statements']} onClear={ticked.clear} busy={printing}
                  note="One PDF, in the order ticked. Ticks stay when you search or change page.">
                  <Button variant="primary" disabled={printing} onClick={printTicked}>
                    <Printer size={16} aria-hidden="true" />
                    <span>{printing ? 'Preparing…' : `Print ${ticked.count} as one PDF`}</span>
                  </Button>
                </BulkBar>
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SoaList;
