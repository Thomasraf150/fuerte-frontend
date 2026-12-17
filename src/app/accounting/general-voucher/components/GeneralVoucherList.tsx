"use client";

import Button from '@/components/Button';
import ErrorAlert from '@/components/ErrorAlert';
import React, { useEffect } from 'react';
import { takeSavedVoucherRef } from './justSavedVoucher';
import { useRouter } from 'nextjs-toploader/app';
import CustomDatatable from '@/components/CustomDatatable';
import VoucherFilters from './VoucherFilters';
import useGeneralVoucher from '@/hooks/useGeneralVoucher';
import { Download, Plus, Printer } from 'react-feather';
import gVTblColumn from './GVTblColumn';
import { RowAcctgEntry } from '@/utils/DataTypes';
import { Card, CardBody, CardHeader, Toolbar } from '@/components/Card';
import { BulkBar, selectColumn } from '@/components/BulkSelect';
import { useRowSelection } from '@/hooks/useRowSelection';
import { PRINT_BATCH_MAX, usePrintBatch } from '@/hooks/usePrintBatch';

const column = gVTblColumn;

// Ticked vouchers, by journal ref (what the single print checks), for one merged PDF.
const refOf = (row: RowAcctgEntry): string => row.journal_ref;

const GeneralVoucherList: React.FC = () => {
  const router = useRouter();
  const {
    dataGV,
    paginationLoading,
    serverSidePaginationProps,
    generalVoucherError,
    refresh,
    setFilters,
    filters,
    exportCheckVouchersToExcel,
    exportLoading,
    setSearchQuery,
  } = useGeneralVoucher();

  // Back from changing a voucher's date: it keeps its old place in the newest-first list, so
  // search for its ref (VoucherFilters has widened the dates to take its new date in).
  useEffect(() => {
    const ref = takeSavedVoucherRef();
    if (ref) setSearchQuery(ref);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ticked = useRowSelection<RowAcctgEntry>(refOf, PRINT_BATCH_MAX);
  const { print, printing } = usePrintBatch('voucher');

  const exportDisabled = exportLoading || !filters?.startDate || !filters?.endDate;

  // New CV / New JV open at /new?type=cv|jv, saved vouchers at /[voucherId]: Back and refresh keep the place.
  // Navigate to detail page on row click (URL-based routing)
  const handleWholeRowClick = (row: RowAcctgEntry) => {
    const type = row?.journal_name === 'Check Voucher' ? 'cv' : 'jv';
    router.push(`/accounting/general-voucher/${row.id}?type=${type}`);
  }

  return (
    <div>
      <div className="max-w-12xl">
        <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 fade-in">
              <VoucherFilters onChange={setFilters} />

              <Card>
                <CardHeader title="General Voucher" />
                <CardBody>
                <Toolbar>
                  <Button variant="primary"
                    type="button"
                    onClick={ () => router.push('/accounting/general-voucher/new?type=cv') }>
                      <Plus size={14} />
                      <span>New CV</span>
                  </Button>
                  <Button variant="secondary"
                    type="button"
                    onClick={ () => router.push('/accounting/general-voucher/new?type=jv') }>
                      <Plus size={14} />
                      <span>New JV</span>
                  </Button>
                  <Button variant="secondary" className="ml-auto"
                    type="button"
                    disabled={exportDisabled}
                    title={!filters?.startDate || !filters?.endDate
                      ? 'Select a date range first'
                      : 'Export check vouchers (in the selected date range and branch) to an Excel file'}
                    onClick={exportCheckVouchersToExcel}>
                      <Download size={14} />
                      <span>{exportLoading ? 'Exporting…' : 'Export to Excel'}</span>
                  </Button>
                </Toolbar>
                  {generalVoucherError && (
                    <ErrorAlert
                      title="The vouchers didn't load."
                      detail={`Error loading general vouchers: ${generalVoucherError}`}
                      onRetry={refresh}
                      className="mb-4"
                    />
                  )}
                  <CustomDatatable
                    loadFailed={Boolean(generalVoucherError)}
                    apiLoading={paginationLoading}
                    title=""
                    onRowClicked={handleWholeRowClick}
                    enableCustomHeader={true}
                    // An amount is searched across every date (not just the filter's range), so a
                    // voucher saved with a mistyped date can still be found; text stays in range.
                    searchPlaceholder="Ref, payee, check # or amount (amounts: all dates)"
                    columns={[selectColumn(ticked, dataGV || [], refOf), ...column()]}
                    data={dataGV || []}
                    serverSidePagination={serverSidePaginationProps}
                  />
                  <BulkBar count={ticked.count} max={ticked.max} noun={['voucher', 'vouchers']} onClear={ticked.clear} busy={printing}
                    note="One PDF, in the order ticked. Ticks stay when you change page.">
                    <Button variant="primary" disabled={printing} onClick={() => print(ticked.rows.map(refOf))}>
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

export default GeneralVoucherList;
