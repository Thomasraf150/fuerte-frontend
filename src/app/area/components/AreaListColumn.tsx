"use client";

import { TableColumn } from 'react-data-table-component';
import { DataArea } from '@/utils/DataTypes';
import { Edit3 } from 'react-feather';
import Button from '@/components/Button';
import MasterDataRemoveButton from '@/components/MasterDataRemoveButton';

/** The row's buttons: the table's Action cell and the phone card both draw these. */
export const renderAreaActions = (row: DataArea, handleUpdateRowClick: (row: DataArea) => void, handleDeleteRow: (row: DataArea) => void) => (
  <div className="flex items-center gap-2">
      <Button variant="secondary" size="sm" onClick={() => handleUpdateRowClick(row)}><Edit3 size={16} aria-hidden="true" />Edit</Button>
      <MasterDataRemoveButton onClick={() => handleDeleteRow(row)} />
  </div>
);

const areaListCol = (handleUpdateRowClick: (row: DataArea) => void, handleDeleteRow: (row: DataArea) => void): TableColumn<DataArea>[] => [
  {
    name: 'Name',
    cell: row => row.name,
    sortable: true,
  },
  // An area has only a name and a description (the old Contact No. and Email columns repeated the description).
  {
    name: 'Description',
    cell: row => row.description,
    sortable: true,
  },
  {
    name: 'Action',
    minWidth: '210px',
    button: true,
    cell: row => renderAreaActions(row, handleUpdateRowClick, handleDeleteRow),
  },
];

export default areaListCol