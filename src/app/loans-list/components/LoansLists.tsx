"use client";

import React, { useMemo, useState } from 'react';
import { useRouter } from 'nextjs-toploader/app';
import CustomDatatable from '@/components/CustomDatatable';
import { CheckCircle, Eye, Trash2 } from 'react-feather';
import { BulkBar, BulkResultNote, SelectBox, selectColumn } from '@/components/BulkSelect';
import { useRowSelection } from '@/hooks/useRowSelection';
import { BULK_APPROVE_MAX } from '@/hooks/useBulkLoanApproval';
import BulkApproveDialog from './BulkApprove/BulkApproveDialog';
import { canBulkApprove } from './BulkApprove/schedulePlan';
import Button from '@/components/Button';
import { Card, CardBody } from '@/components/Card';
import LoanPhoneRow from '@/components/LoanPhoneRow';
import loansListColumn from './LoansListColumn';
import { BorrLoanRowData } from '@/utils/DataTypes';
import useLoans from '@/hooks/useLoans';
import { usePendingDeletions, PendingDeletionInfo } from '@/hooks/usePendingDeletions';
import useDeletionRequests from '@/hooks/useDeletionRequests';
import { isLoanDeletable, showPendingLoanDeletion } from '@/hooks/loanDelete';
import { pendingDeletionRowStyles } from '@/components/PendingDeletion/rowStyles';

const idOf = (row: BorrLoanRowData): string => String(row.id);
const labelOf = (row: BorrLoanRowData): string =>
  `${row.loan_ref || `Loan ${row.id}`} ${row.borrower ? `${row.borrower.lastname}, ${row.borrower.firstname}` : ''}`.trim();
/** All or nothing, so a result never lists failures; one array, so the note's focus effect runs once. */
const NO_FAILURES: never[] = [];
/** A For Approval loan with no term has no dates to make, so it has no box (audit 2026-12-16, 16a). */
const whyNot = (row: BorrLoanRowData): string | null => (row.status === 0 && !canBulkApprove(row) ? 'No term' : null);

const LoansLists: React.FC = () => {
  const router = useRouter();
  const {
    dataLoans,
    loansLoading,
    serverSidePaginationProps,
    handleDeleteLoans,
    refreshLoans,
  } = useLoans();
  // Tick For Approval loans and approve them with one pattern (BulkApproveDialog).
  const ticked = useRowSelection<BorrLoanRowData>(idOf, BULK_APPROVE_MAX);
  const [reviewing, setReviewing] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const entityIds = useMemo(
    () => (dataLoans ?? []).map((r: any) => Number(r.id)).filter(Boolean),
    [dataLoans]
  );

  const { pendingByEntityId, loading: pendingLoading, refresh: refreshPending } = usePendingDeletions('loan', entityIds);
  const { cancel: cancelDeletionRequest } = useDeletionRequests();

  const handleRowClick = async (data: BorrLoanRowData) => {
    await handleDeleteLoans(String(data.id), 'rm_loans', refreshPending);
  };

  const handleViewWholeLoan = (data: BorrLoanRowData) => {
    router.push(`/loans-list/${data.id}`);
  };

  // Shared with the loan page's More menu (hooks/loanDelete.ts).
  const handlePendingClick = (row: BorrLoanRowData, info: PendingDeletionInfo) =>
    showPendingLoanDeletion(info, row, {
      onView: () => router.push('/approvals'),
      cancel: cancelDeletionRequest,
      refresh: refreshPending,
    });

  return (
    <div>
      <div className="max-w-12xl">
        <div className="grid grid-cols-1 gap-4">
          <div className="">
            {/* One card on the page, so no card title: it would only repeat the page title (Decision 3). */}
            <Card>
              <CardBody>
                {done && <BulkResultNote line={done} failures={NO_FAILURES} onDismiss={() => setDone(null)} />}
                <CustomDatatable
                  apiLoading={loansLoading || pendingLoading}
                  columns={[
                    selectColumn(ticked, dataLoans ?? [], labelOf, canBulkApprove, whyNot),
                    ...loansListColumn(handleRowClick, handleViewWholeLoan, pendingByEntityId, handlePendingClick),
                  ]}
                  data={dataLoans}
                  serverSidePagination={{ ...serverSidePaginationProps, recordType: 'loan', recordTypePlural: 'loans' }}
                  enableCustomHeader={true}
                  title={''}
                  conditionalRowStyles={pendingDeletionRowStyles<BorrLoanRowData>(pendingByEntityId)}
                  rowHref={(row) => `/loans-list/${row.id}`}
                  mobileActions={(row) => {
                    const info = pendingByEntityId.get(Number(row.id));
                    const deletable = isLoanDeletable(row);
                    return (
                      <>
                        {canBulkApprove(row) && (
                          <span className="inline-flex items-center gap-2 text-sm text-body dark:text-bodydark">
                            <SelectBox label={`Tick ${labelOf(row)} to approve`} checked={ticked.isTicked(row)}
                              disabled={ticked.full && !ticked.isTicked(row)} onChange={() => ticked.toggle(row)} />
                            <span aria-hidden="true">Tick to approve</span>
                          </span>
                        )}
                        <Button variant="secondary" size="sm" onClick={() => handleViewWholeLoan(row)}>
                          <Eye size="16" aria-hidden="true" />
                          <span>View</span>
                        </Button>
                        {deletable && info && (
                          <Button variant="secondary" size="sm" onClick={() => handlePendingClick(row, info)}>
                            <Trash2 size="16" aria-hidden="true" />
                            <span>Already in deletion queue</span>
                          </Button>
                        )}
                        {deletable && !info && (
                          <Button variant="danger" size="sm" onClick={() => handleRowClick(row)}>
                            <Trash2 size="16" aria-hidden="true" />
                            <span>Remove</span>
                          </Button>
                        )}
                      </>
                    );
                  }}
                  mobileRow={(row) => (
                    <LoanPhoneRow
                      row={row}
                      note={
                        pendingByEntityId.has(Number(row.id)) && isLoanDeletable(row)
                          ? 'Deletion pending'
                          : undefined
                      }
                    />
                  )}
                />
                {/* Not disabled while the review is open (the modal covers it): a disabled button drops focus,
                    and the dialog hands focus back to whatever opened it. */}
                <BulkBar count={ticked.count} max={ticked.max} noun={['loan', 'loans']} onClear={ticked.clear}
                  note="For Approval loans only. Ticks stay when you search or change page.">
                  <Button variant="primary" onClick={() => setReviewing(true)}>
                    <CheckCircle size={16} aria-hidden="true" />
                    <span>{`Approve ${ticked.count}…`}</span>
                  </Button>
                </BulkBar>
                {reviewing && (
                  <BulkApproveDialog
                    loans={ticked.rows}
                    onCancel={() => setReviewing(false)}
                    onApproved={(result) => {
                      setReviewing(false);
                      ticked.clear();
                      setDone(result.message);
                      refreshLoans();
                    }}
                  />
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoansLists;
