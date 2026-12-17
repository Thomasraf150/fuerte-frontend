"use client"
import Button from '@/components/Button';
import React, { useEffect, useMemo } from 'react';
import { useForm, SubmitHandler, Controller } from 'react-hook-form';
import { Home, Edit3, ChevronDown, Save, RotateCw } from 'react-feather';
import ReactSelect from '@/components/ReactSelect';
import FormLabel from '@/components/FormLabel';
import FormInput from '@/components/FormInput';
import useVendor from '@/hooks/useVendor';
import { RowVendorsData, RowCustCatData, RowSupCatData } from '@/utils/DataTypes';

interface ParentFormBr {
  setShowForm: (v: boolean) => void;
  fetchVendors: (v: string) => void;
  createVendor: (d: RowVendorsData) => Promise<{success: boolean, error?: string, data?: any}>;
  vendorTypeId: string;
  vendorLoading: boolean;
  dataCustCat: RowCustCatData[] | undefined;
  singleData: RowVendorsData | undefined;
}

interface Option {
  value: string | undefined;
  label: string;
  hidden?: boolean;
}

const CustomerForm: React.FC<ParentFormBr> = ({ setShowForm, vendorTypeId, fetchVendors, createVendor, vendorLoading, dataCustCat, singleData }) => {
  const { register, handleSubmit, setValue, reset, watch, formState: { errors }, control } = useForm<RowVendorsData>();
  // const { createVendor, dataCustCat, loading } = useVendor();

  // Built during render, not in an effect: the saved category's option must already be in the
  // select when its value goes in, or Edit opens blank (2026-10-13).
  const optionsCustCat = useMemo<Option[]>(() => (dataCustCat && Array.isArray(dataCustCat) ? [
    { value: '', label: 'Select a Category', hidden: true },
    ...dataCustCat.map(bSub => ({ value: String(bSub.id), label: bSub.name })),
  ] : []), [dataCustCat]);

  // Fill the form when it opens or another vendor is picked -- never when the category list
  // arrives, which wiped (Create) or reverted (Edit) what was typed while it loaded (2026-10-13).
  useEffect(() => {
    setValue('vendor_type_id', vendorTypeId);
    setValue('id', singleData?.id ?? '');
    setValue('name', singleData?.name ?? '');
    setValue('tin', singleData?.tin ?? '');
    setValue('address', singleData?.address ?? '');
    setValue('bill_address', singleData?.bill_address ?? '');
    setValue('customer_category_id', singleData?.customer_category_id ?? '');
    setValue('credit_limit', singleData?.credit_limit ?? '');
    setValue('is_allow_excess_limit', singleData?.is_allow_excess_limit ?? false);
    setValue('remarks', singleData?.remarks ?? '');
  }, [vendorTypeId, singleData, setValue]);

  // Edit: the saved category goes in again once its options are in the select (a select cannot
  // take a value it has no option for).
  const categoriesReady = optionsCustCat.length > 0;
  useEffect(() => {
    if (singleData && categoriesReady) setValue('customer_category_id', singleData.customer_category_id ?? '');
  }, [singleData, categoriesReady, setValue]);

  const onSubmit: SubmitHandler<RowVendorsData> = async (data) => {
    console.log(data, ' data');
    const result = await createVendor(data);
    
    // Only close form and refetch on successful submission
    if (result.success) {
      fetchVendors(vendorTypeId);
      setShowForm(false);
    }
    // Form stays open on errors for user to fix and retry
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className='mt-2'>
          <FormInput
            label="Name"
            id="name"
            type="text"
            icon={Edit3}
            register={register('name', { required: true })}
            error={errors.name && "Account name is required"}
          />
        </div>

        <div>
          <FormInput
            label="TIN"
            id="tin"
            type="text"
            icon={Edit3}
            register={register('tin', { required: true })}
            error={errors.tin && "tin is required"}
            className='mt-2'
          />
        </div>

        <div>
          <FormInput
            label="Address"
            id="address"
            type="text"
            icon={Edit3}
            register={register('address', { required: true })}
            error={errors.address && "address is required"}
            className='mt-2'
          />
        </div>

        <div>
          <FormInput
            label="Bill Address"
            id="bill_address"
            type="text"
            icon={Edit3}
            register={register('bill_address', { required: true })}
            error={errors.bill_address && "bill address is required"}
            className='mt-2'
          />
        </div>

        <div>
          <FormInput
            label="Category"
            id="customer_category_id"
            type="select"
            icon={ChevronDown}
            register={register('customer_category_id')}
            error={errors.customer_category_id?.message}
            options={optionsCustCat}
            className='mt-2'
          />
        </div>

        <div>
          <FormInput
            label="Credit Limit"
            id="credit_limit"
            type="text"
            icon={Edit3}
            register={register('credit_limit', { required: true })}
            error={errors.credit_limit && "credit limit is required"}
            // A peso box: commas as you type, saved without them (a typed "1,000" reached the server as is).
            formatType="number"
            value={watch('credit_limit') ? String(watch('credit_limit')) : ''}
            className='mt-2'
          />
        </div>

        <div className='col-span-1'>
          <FormInput
            label="Allow Excess Limit"
            id="is_allow_excess_limit"
            type="checkbox"
            icon={Edit3}
            register={register('is_allow_excess_limit')}
            error={errors.is_allow_excess_limit && "is allow excess limit is required"}
            className='mt-10'
          />
        </div>

        <div className=''>
          <FormInput
            label="Remarks"
            id="remarks"
            type="text"
            icon={Edit3}
            register={register('remarks')}
            error={errors.remarks && "remarks is required"}
            className='mt-2'
          />
        </div>
      </div>

      <div className="flex justify-end gap-4.5 mt-5">
        <Button variant="secondary"
          type="button"
          onClick={() => { setShowForm(false); }}>
          Cancel
        </Button>
        <Button variant="primary"
          type="submit"
          disabled={vendorLoading}>
          {vendorLoading ? (
            <>
              <RotateCw size={17} className="animate-spin mr-1" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save size={17} className="mr-1" />
              <span>Save</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
};

export default CustomerForm;