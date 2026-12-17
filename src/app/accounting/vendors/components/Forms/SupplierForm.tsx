"use client"
import Button from '@/components/Button';
import React, { useEffect, useMemo } from 'react';
import { useForm, SubmitHandler, Controller } from 'react-hook-form';
import { Home, Edit3, ChevronDown, Save, RotateCw } from 'react-feather';
import ReactSelect from '@/components/ReactSelect';
import FormLabel from '@/components/FormLabel';
import FormInput from '@/components/FormInput';
import { MAX_PLAUSIBLE_DATE, MIN_PLAUSIBLE_DATE, boundsAllowing } from '@/constants/dateBounds';
import useVendor from '@/hooks/useVendor';
import { RowVendorsData, RowSupCatData } from '@/utils/DataTypes';

interface ParentFormBr {
  setShowForm: (v: boolean) => void;
  fetchVendors: (v: string) => void;
  createVendor: (d: RowVendorsData) => Promise<{success: boolean, error?: string, data?: any}>;
  vendorTypeId: string;
  dataSupplierCat: RowSupCatData[] | undefined;
  loading: boolean;
  vendorLoading: boolean;
  singleData: RowVendorsData | undefined;
}

interface Option {
  value: string | undefined;
  label: string;
  hidden?: boolean;
}

const SupplierForm: React.FC<ParentFormBr> = ({ setShowForm, vendorTypeId, fetchVendors, createVendor, dataSupplierCat, loading, vendorLoading, singleData }) => {
  const { register, handleSubmit, setValue, reset, formState: { errors }, control } = useForm<RowVendorsData>();

  // Built during render, not in an effect: the saved category's option must already be in the
  // select when its value goes in, or Edit opens blank (2026-10-13).
  const optionsSubCat = useMemo<Option[]>(() => (dataSupplierCat && Array.isArray(dataSupplierCat) ? [
    { value: '', label: 'Select a Category', hidden: true },
    ...dataSupplierCat.map(bSub => ({ value: String(bSub.id), label: bSub.name })),
  ] : []), [dataSupplierCat]);

  // Fill the form when it opens or another vendor is picked -- never when the category list
  // arrives, which wiped (Create) or reverted (Edit) what was typed while it loaded (2026-10-13).
  useEffect(() => {
    setValue('vendor_type_id', vendorTypeId);
    setValue('id', singleData?.id ?? '');
    setValue('name', singleData?.name ?? '');
    setValue('tin', singleData?.tin ?? '');
    setValue('address', singleData?.address ?? '');
    setValue('supplier_category_id', singleData?.supplier_category_id ?? '');
    setValue('tax_excempty_date', singleData?.tax_excempty_date ?? '');
    setValue('remarks', singleData?.remarks ?? '');
  }, [vendorTypeId, singleData, setValue]);

  // Edit: the saved category goes in again once its options are in the select (a select cannot
  // take a value it has no option for).
  const categoriesReady = optionsSubCat.length > 0;
  useEffect(() => {
    if (singleData && categoriesReady) setValue('supplier_category_id', singleData.supplier_category_id ?? '');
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
            label="Supplier Name"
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
            label="Supplier Category"
            id="supplier_category_id"
            type="select"
            icon={ChevronDown}
            register={register('supplier_category_id')}
            error={errors.supplier_category_id?.message}
            options={optionsSubCat}
            className='mt-2'
            isLoading={!dataSupplierCat}
            loadingMessage="Loading categories..."
          />
        </div>

        <div className=''>
          <FormInput
            label="Tax Excempt Date"
            id="tax_excempty_date"
            type="date"
            icon={Edit3}
            register={register('tax_excempty_date')}
            // Stops a half-typed year (0026); a date already on the record is let through (dateBounds).
            {...boundsAllowing(singleData?.tax_excempty_date, MIN_PLAUSIBLE_DATE, MAX_PLAUSIBLE_DATE)}
            error={errors.tax_excempty_date && "tax excempty date is required"}
            className='mt-2'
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

export default SupplierForm;