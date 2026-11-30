"use client";

import { TableColumn } from 'react-data-table-component';
import { DataBank } from '@/utils/DataTypes';
import { Edit3 } from 'react-feather';
import Button from '@/components/Button';
import MasterDataRemoveButton from '@/components/MasterDataRemoveButton';

const bankListCol = (handleUpdateRowClick: (row: DataBank) => void, handleDeleteRow: (row: DataBank) => void): TableColumn<DataBank>[] => [
  {
    name: 'Name',
    cell: row => row.name,
    sortable: true,
  },
  {
    name: 'Address',
    cell: row => row.address,
    sortable: true,
  },
  {
    name: 'Contact No.',
    cell: row => {
      return (
        <div className='d-flex justify-content-left align-items-center text-truncate'>
            <div className='d-flex flex-column text-truncate'>
                <span className="cell-text" data-tag="allowRowEvents" title={String(row.phone || row.mobile || '')}>{row.phone || row.mobile}</span>
            </div>
        </div> 
      )
    },
    sortable: true,
    hide: 1439,
  },
  {
    name: 'Email',
    cell: row => {
      return (
        <div className='d-flex justify-content-left align-items-center text-truncate'>
            <div className='d-flex flex-column text-truncate'>
                <span className="cell-text" data-tag="allowRowEvents" title={String(row.email ?? '')}>{row.email}</span>
            </div>
        </div> 
      )
    },
    sortable: true,
    hide: 1439,
  },
  {
    name: 'Action',
    minWidth: '210px',
    button: true,
    cell: row => {
      return (
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => handleUpdateRowClick(row)}><Edit3 size={16} aria-hidden="true" />Edit</Button>
          <MasterDataRemoveButton onClick={() => handleDeleteRow(row)} />
        </div>
      );
    },
  },
];

export default bankListCol