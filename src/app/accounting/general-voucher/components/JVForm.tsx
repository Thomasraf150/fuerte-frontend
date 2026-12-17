"use client"
import Button from '@/components/Button';
import { moneyTyped, skipComma, withCommasKeepCaret } from '@/utils/moneyInput';
import { CardBody, CardHeader, Toolbar } from '@/components/Card';
import { MIN_BUSINESS_DATE, maxBusinessDate } from '@/constants/dateBounds';
import React, { useEffect, useMemo, useState } from 'react';
import { useForm, SubmitHandler, Controller } from 'react-hook-form';
import { Home, Edit3, ChevronDown, Plus, Trash2, Printer, Save, RotateCw } from 'react-feather';
import ReactSelect from '@/components/ReactSelect';
import FormLabel from '@/components/FormLabel';
import FormInput from '@/components/FormInput';
import PayeeView from './PayeeView';
import PayeeSelect from '@/components/PayeeSelect';
import usePayee from '@/hooks/usePayee';
import useCoa from '@/hooks/useCoa';
import moment from 'moment';
import { showConfirmationModal } from '@/components/ConfirmationModal';
import { confirmJournalDate } from './confirmJournalDate';
import { rememberSavedJournalDate } from './justSavedVoucher';
import { escapeHtml } from '@/utils/html';
import { toast } from '@/utils/notify';
import { useCanEditVouchers } from '@/hooks/useRoleGates';
import VoucherBranchField, { VoucherBranch, rememberVoucherBranch } from '@/components/VoucherBranchField';

// import useGeneralVoucher from '@/hooks/useGeneralVoucher';
import { RowAcctgEntry, DataSubBranches, RowAcctgDetails, DataChartOfAccountList, RowVendorsData, SelectOption } from '@/utils/DataTypes';
import {
  parseFinancialAmount,
  addAmounts,
  validateDoubleEntry,
  formatWithThousandsSeparator,
  isValidFinancialInput,
  CURRENCY_PRECISION
} from '@/utils/financial';
interface ParentFormBr {
  setShowForm: (b: boolean) => void;
  actionLbl: string;
  singleData: RowAcctgEntry | undefined;
  createGV: (row: RowAcctgEntry) => Promise<{success: boolean, error?: string, data?: any}>;
  fetchGV: (a: string, b: string, c: string) => void;
  printSummaryTicketDetails: (a: string) => void;
  printLoading: boolean;
  loading: boolean;
  generalVoucherLoading: boolean;
  pubSubBrId: string;
  /** A saved voucher's Branch block (MoveVoucherBranch), shown where a new voucher shows its picker. */
  branchSlot?: React.ReactNode;
}

const JVForm: React.FC<ParentFormBr> = ({ setShowForm, singleData, actionLbl, createGV, fetchGV, printSummaryTicketDetails, printLoading, loading, generalVoucherLoading, pubSubBrId, branchSlot }) => {
  // Cancel Entry is for Accounting, Admin and Owner (Q40(a), 2026-11-13).
  const canEditVouchers = useCanEditVouchers();
  const { register, handleSubmit, setValue, reset, formState: { errors }, control } = useForm<RowAcctgEntry>();
  const [rows, setRows] = useState<RowAcctgDetails[]>([{ acctg_entries_id: "", accountLabel: "", acctnumber: "", debit: "", credit: "" }]);
  const { coaDataAccount, fetchCoaDataTable } = useCoa();
  // const { createGV, fetchGV, loading } = useGeneralVoucher();
  const [ showPayee, setShowPayee ] = useState<boolean>(false);
  // Partial<> because an inline-created payee is only { id, name } — the picker
  // still hands back a full vendor row, which remains assignable.
  const [ dataPayee, setDataPayee ] = useState<Partial<RowVendorsData>>();
  // An existing voucher opened from the list — not a new one being drafted.
  const isSavedVoucher = singleData !== undefined;
  // Skipped for a saved voucher: the control is read-only there, so pulling the
  // whole payee list would be a wasted round-trip on every voucher merely opened.
  const { payees, createPayee, loading: payeeLoading, creating: payeeCreating, loadFailed: payeeLoadFailed } = usePayee(!isSavedVoucher);
  const [activeInput, setActiveInput] = useState<{ index: number; field: 'debit' | 'credit' } | null>(null);
  // The branch a new voucher is filed under; named on the Save button so it is seen before saving.
  const [branch, setBranch] = useState<VoucherBranch | null>(null);

  useEffect(() => {
    fetchCoaDataTable();
    setValue('journal_name', 'Journal Voucher');
    if (singleData !== undefined) {
      setValue('id', singleData?.id ?? '');
      setValue('vendor_id', singleData?.vendor_id ?? '');
      setValue('acctg_details', singleData?.acctg_details ?? '');
      setValue('journal_date', moment(singleData?.journal_date).format('YYYY-MM-DD') ?? '');
      setValue('check_no', singleData?.check_no ?? '');
      setValue('journal_desc', singleData?.journal_desc ?? '');
      setRows(singleData?.acctg_details);
      setDataPayee(singleData?.vendor);
    }
  }, [singleData]);

  useEffect(() => {
    setValue('vendor_id', dataPayee?.id ?? '');
  }, [dataPayee]);

  const payeeOptions = useMemo<SelectOption[]>(
    () => payees.map((p) => ({ value: p.id, label: p.name })),
    [payees],
  );

  /**
   * What the combobox shows. Falls back to the borrower's name for entries that
   * carry a borrower_id and no vendor — the same precedence the read-only input
   * used. Display-only: it has no id, so vendor_id stays empty.
   */
  const selectedPayeeOption = useMemo<SelectOption | null>(() => {
    if (dataPayee?.name) return { value: dataPayee.id ?? '', label: dataPayee.name };
    if (singleData?.borrower_full_name) return { value: '', label: singleData.borrower_full_name };
    return null;
  }, [dataPayee, singleData]);

  const handleSelectPayee = (option: SelectOption | null) => {
    setDataPayee(option ? { id: option.value, name: option.label } : undefined);
  };

  const handleCreatePayee = async (name: string) => {
    const created = await createPayee(name);
    if (created) setDataPayee({ id: created.id, name: created.name });
  };

  const flattenAccountsToOptions = (
    accounts: DataChartOfAccountList[],
    level: number = 1
  ): { label: string; value: string }[] => {
    // Initialize an empty array for options
    let options: { label: string; value: string }[] = [];
  
    accounts.forEach((account) => {
      // Skip inactive accounts from dropdown options
      if (!account.is_active) return;

      // Add the current account with indentation based on level
      options.push({
        label: `${'—'.repeat(level - 1)} ${account.account_name}`,
        value: account?.number?.toString(),
      });

      // Recursively process sub-accounts
      if (account.subAccounts) {
        options = options.concat(flattenAccountsToOptions(account.subAccounts, level + 1));
      }
    });

    return options;
  };

  // Add the default empty option only once at the top
  const getAccountOptions = (accounts: DataChartOfAccountList[]): { label: string; value: string }[] => {
    const flattenedOptions = flattenAccountsToOptions(accounts);
    return [{ label: "Select a Parent account", value: "" }, ...flattenedOptions];
  };

  const optionsCoaData = getAccountOptions(coaDataAccount ?? []);

  const addRow = () => {
    setRows([...rows, { acctg_entries_id: "", accountLabel: "", acctnumber: "", debit: "", credit: "" }]);
  };

  const removeRow = (index: number) => {
    if (rows.length > 1) {
      setRows(rows.filter((_, i) => i !== index));
    }
  };

  const handleChange = (index: number, field: keyof RowAcctgDetails, value: string, label: string) => {
    const newRows = [...rows];

    if (field === 'debit' || field === 'credit') {
      const unformattedValue = value.replace(/,/g, '');
      // Allow numbers and up to 4 decimal places (matches DB DECIMAL(19,4))
      if (isValidFinancialInput(unformattedValue)) {
        newRows[index][field] = unformattedValue;
        // When a value is entered in one, clear the other
        if (unformattedValue && parseFinancialAmount(unformattedValue).greaterThan(0)) {
          if (field === 'debit') {
            newRows[index].credit = '';
          } else {
            newRows[index].debit = '';
          }
        }
      }
    } else {
      newRows[index][field] = value;
    }

    newRows[index].accountLabel = label;
    if (singleData !== undefined) {
      newRows[index].acctg_entries_id = String(singleData?.id);
    }
    setRows(newRows);
  };

  const calculateTotal = (field: "debit" | "credit") => {
    const amounts = rows.map(row => parseFinancialAmount(row[field] || '0'));
    const total = addAmounts(...amounts);
    return formatWithThousandsSeparator(total, 2);
  };

  useEffect(() => {
    setValue('acctg_details', rows);
  }, [rows])

  const onSubmit: SubmitHandler<RowAcctgEntry> = async (data) => {
    // Extract debit and credit amounts from rows
    const debits = rows.map(row => row.debit || '0');
    const credits = rows.map(row => row.credit || '0');

    // Validate double-entry accounting using Decimal.js
    const validation = validateDoubleEntry(debits, credits);

    if (!validation.isValid) {
      toast.error(
        `Debit and credit are not equal! Difference: ${formatWithThousandsSeparator(validation.difference, CURRENCY_PRECISION)}`
      );
      return;
    }
    if (!(await confirmJournalDate(data.journal_date))) return;
    const isConfirmed = await showConfirmationModal(
      branch ? `Save this voucher to ${escapeHtml(branch.name)}?` : 'Are you sure?',
      'You won\'t be able to revert this!',
      'Yes, save it',
    );
    if (isConfirmed) {
      const result = await createGV(data);
      if (result.success) {
        if (data.branch_sub_id) rememberVoucherBranch(String(data.branch_sub_id));
        rememberSavedJournalDate(data.journal_date);
        fetchGV(pubSubBrId,"","");
        setShowForm(false);
      }
    }
  };

  const handleCancelEntry = async (data: RowAcctgEntry) => {
    console.log(data, ' RowAcctgEntry');
    const isConfirmed = await showConfirmationModal(
      '<p style="line-height: 1.4"> Are you sure you want  to cancel this entry? </p>',
      'You won\'t be able to revert this!',
      'Yes, cancel it',
    );
    if (isConfirmed) {
      const result = await createGV(data);
      if (result.success) {
        fetchGV(pubSubBrId,"","");
        setShowForm(false);
      }
    }
  }

  return (
    <>
      {showPayee && (
        <PayeeView setShowPayee={setShowPayee} setDataPayee={setDataPayee} />
      )}
      <div>
        <CardHeader title={<>{actionLbl} {singleData && (<>- <span className="font-bold text-orange-500"> {singleData?.journal_ref}</span></>)}</>} />
        <CardBody>
        {singleData !== undefined ? (
          <Toolbar>
            <Button variant="secondary"
              type="button"
              onClick={() => printSummaryTicketDetails(singleData?.journal_ref)}
              disabled={printLoading}>
              <Printer size={19} className="pt-1 mr-1" /> {printLoading ? 'Generating...' : 'Print'}
            </Button>
          </Toolbar>
        ) : (
          <></>
        )}
        <form onSubmit={handleSubmit(onSubmit)}>
          {isSavedVoucher && branchSlot && <div className="mb-5">{branchSlot}</div>}
          {!isSavedVoucher && (
            <div className="mb-5">
              <Controller
                control={control}
                name="branch_sub_id"
                rules={{ required: 'Choose the branch this voucher belongs to.' }}
                render={({ field, fieldState }) => (
                  <VoucherBranchField
                    value={field.value ?? ''}
                    prefix="JV"
                    error={fieldState.error?.message}
                    onChange={(b) => { setBranch(b); field.onChange(b?.id ?? ''); }}
                  />
                )}
              />
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 mb-5">
            <div className='mt-2'>
              <FormInput
                label="Date"
                id="journal_date"
                type="date"
                icon={Edit3}
                // A native date input commits a zero-padded partial year on the first year
                // keystroke (0026-01-15, reported as valid). With min/max the browser blocks
                // the submit before any request. See src/constants/dateBounds.ts.
                min={MIN_BUSINESS_DATE}
                max={maxBusinessDate()}
                register={register('journal_date', { required: true })}
                error={errors.journal_date && "Date is required"}
              /> 
            </div>

            <div>
              <FormInput
                label="Check #"
                id="check_no"
                type="text"
                icon={Edit3}
                register={register('check_no')}
                error={errors.check_no && "something went wrong"}
                className='mt-2'
              />
            </div>

            <div className='mt-2'>
              <label
                className="mb-1.5 block text-sm font-semibold text-black dark:text-white"
                htmlFor="vendor_id"
              >
                Payee
              </label>
              <PayeeSelect
                inputId="vendor_id"
                options={payeeOptions}
                value={selectedPayeeOption}
                onChange={handleSelectPayee}
                onCreate={handleCreatePayee}
                isLoading={payeeLoading}
                isCreating={payeeCreating}
                // Hide "Add new payee" when the payee list failed to load —
                // there would be nothing to check a new name against.
                canCreate={!payeeLoadFailed}
                // Read-only once saved: updateGvEntry never sends vendor_id, so a
                // payee changed here would silently fail to save. Same reasoning
                // as CVForm.
                isDisabled={isSavedVoucher}
              />
              {!isSavedVoucher && (
                <Button variant="secondary" className="mt-2"
                  type="button"
                  onClick={() => { setShowPayee(true); }}
                  disabled={payeeCreating}>
                  Browse by category
                </Button>
              )}
            </div>
            <div className='md:col-span-3'>
              <FormInput
                label="Particulars"
                id="journal_desc"
                type="text"
                icon={Edit3}
                register={register('journal_desc', { required: true })}
                error={errors.journal_desc && "journal_desc is required"}
                className='mt-2'
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 mb-5">
            <div>
              <div className="border-b border-stroke pb-3 mb-4 dark:border-strokedark">
                <h6 className="text-sm font-bold uppercase tracking-wide text-primary dark:text-olive-300">Voucher Details</h6>
              </div>
              <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-stroke dark:border-strokedark">
                <thead className="bg-gray-2 dark:bg-meta-4">
                  <tr className="text-left">
                    <th className="p-2 border">Account Title</th>
                    <th className="p-2 border text-right">Debit</th>
                    <th className="p-2 border text-right">Credit</th>
                    <th className="p-2 border text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index} className="border">
                      <td className="p-2 border w-[30%]">
                        <Controller
                          control={control}
                          name={`acctg_details.${index}.acctnumber`} // Registering field dynamically
                          render={({ field }) => {
                            return (
                              <ReactSelect
                                {...field}
                                options={optionsCoaData}
                                onChange={(selectedOption) => {
                                  handleChange(index, 'acctnumber', selectedOption?.value || '', selectedOption?.label || '');
                                  field.onChange(selectedOption?.value || '');
                                }}
                                value={field.value ? optionsCoaData.find(opt => opt.value === field.value) || null : null}
                                placeholder="Select Account"
                                // The table's overflow-x-auto wrapper clips an inline menu; portal it to the body.
                                menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                                menuPosition="fixed"
                                // With under 200px below the row, it opens upward rather than squeezing into a sliver.
                                minMenuHeight={200}
                                isLoading={!coaDataAccount || optionsCoaData.length <= 1}
                                loadingMessage={() => "Loading accounts..."}
                              />
                            );
                          }}
                        />
                      </td>
                      <td className="p-2 border w-[30%]">
                        <input
                          type="text"
                          className="h-10 w-full rounded-lg border border-field bg-white px-3 text-right text-sm tabular-nums text-black focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:bg-gray-2 disabled:opacity-60 dark:border-field-dark dark:bg-form-input dark:text-white"
                          inputMode="decimal"
                          aria-label={`Debit, line ${index + 1}`}
                          // While typing: commas, two centavo digits at most, the cursor kept in place.
                          value={activeInput?.index === index && activeInput?.field === 'debit' ? moneyTyped(row.debit ?? '') : (row.debit ? formatWithThousandsSeparator(row.debit, 2) : '')}
                          onChange={(e) => handleChange(index, "debit", withCommasKeepCaret(e.target, moneyTyped), '')}
                          onKeyDown={skipComma}
                          disabled={!!row.credit}
                          onFocus={() => setActiveInput({ index, field: 'debit' })}
                          onBlur={() => setActiveInput(null)}
                        />
                      </td>
                      <td className="p-2 border w-[30%]">
                        <input
                          type="text"
                          className="h-10 w-full rounded-lg border border-field bg-white px-3 text-right text-sm tabular-nums text-black focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:bg-gray-2 disabled:opacity-60 dark:border-field-dark dark:bg-form-input dark:text-white"
                          inputMode="decimal"
                          aria-label={`Credit, line ${index + 1}`}
                          // While typing: commas, two centavo digits at most, the cursor kept in place.
                          value={activeInput?.index === index && activeInput?.field === 'credit' ? moneyTyped(row.credit ?? '') : (row.credit ? formatWithThousandsSeparator(row.credit, 2) : '')}
                          onChange={(e) => handleChange(index, "credit", withCommasKeepCaret(e.target, moneyTyped), '')}
                          onKeyDown={skipComma}
                          disabled={!!row.debit}
                          onFocus={() => setActiveInput({ index, field: 'credit' })}
                          onBlur={() => setActiveInput(null)}
                        />
                      </td>
                      <td className="p-2 border text-center flex gap-3 justify-center w-[100%]">
                        <Button variant="secondary"
                          type="button"
                          onClick={addRow}>
                          <Plus size={16} /> <span>Add row</span>
                        </Button>
                        {rows.length > 1 && (
                          <Button variant="danger"
                            type="button"
                            onClick={() => removeRow(index)}>
                            <Trash2 size={16} /> <span>Remove</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-black bg-gray-2 font-bold dark:border-white dark:bg-meta-4">
                    <th className="p-2 border text-right">TOTAL</th>
                    <th className="p-2 border text-right tabular-nums">{calculateTotal("debit")}</th>
                    <th className="p-2 border text-right tabular-nums">{calculateTotal("credit")}</th>
                    <th className="p-2 border"></th>
                  </tr>
                </tfoot>
              </table>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-4.5">
            <Button variant="secondary"
              type="button"
              onClick={() => setShowForm(false)}>
              Back
            </Button>
            {canEditVouchers === true && singleData !== undefined && singleData?.is_cancelled === false && (
              <Button variant="danger"
                type="button"
                onClick={() => { return handleCancelEntry(singleData); }}>
                Cancel Entry
              </Button>
            )}
            {singleData === undefined && (
              <Button variant="primary"
                type="submit"
                disabled={generalVoucherLoading}>
                {generalVoucherLoading ? (
                  <>
                    <RotateCw size={17} className="animate-spin mr-1" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save size={17} className="mr-1" />
                    <span>{branch ? `Save to ${branch.name}` : 'Save'}</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
        </CardBody>
      </div>
    </>
  );
};

export default JVForm;