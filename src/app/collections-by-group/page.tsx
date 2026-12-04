import React, { Suspense } from 'react';
import DefaultLayout from '@/components/Layouts/DefaultLayout';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import OwnerGuard from '@/components/Guards/OwnerGuard';
import { SkeletonBlock } from '@/components/LoadingStates';
import ByGroupHome from './components/ByGroupHome';

export const metadata = {
  title: 'Collections by Group',
  description: '',
};

/** Owner only: the server refuses everyone else too (CollectionsByGroupService). */
const CollectionsByGroupPage: React.FC = () => (
  <DefaultLayout>
    <OwnerGuard>
      <div className="mx-auto no-print">
        <Breadcrumb pageName="Collections by Group" />
      </div>
      <Suspense fallback={<SkeletonBlock rows={6} label="Loading…" />}>
        <ByGroupHome />
      </Suspense>
    </OwnerGuard>
  </DefaultLayout>
);

export default CollectionsByGroupPage;
