"use client";

import { useDownloadPdf } from '@/hooks/useDownloadPdf';
import { toast } from '@/utils/notify';

/**
 * "Print ticked" on the General Voucher and Statement of Account lists (audit 2026-12-16, item 17):
 * ONE merged PDF in ONE tab, because opening a tab per document is stopped by the popup blocker.
 * The server checks each document as the single print does and leaves out any the user may not
 * print; those come back in `skipped` and are named in a toast.
 */
export type BatchDocument = 'voucher' | 'statement-of-account';

/** The most documents one merged PDF takes; the server refuses more (PrintBatch::MAX_ITEMS). */
export const PRINT_BATCH_MAX = 30;

const PRINT_BATCH = `mutation PrintBatch($document: String!, $refs: [String!]!) {
  printBatch(document: $document, refs: $refs) { url skipped }
}`;

interface PrintBatchResult { url: string | null; skipped: string[] }

export function usePrintBatch(document: BatchDocument) {
  const { download, printing } = useDownloadPdf();

  /** `refs`: journal refs for vouchers, loan ids for statements; `labelOf` names a skipped one. */
  const print = async (refs: string[], labelOf: (ref: string) => string = (r) => r): Promise<void> => {
    let skipped: string[] = [];
    await download({
      query: PRINT_BATCH,
      variables: { document, refs },
      extractUrl: (data: { printBatch?: PrintBatchResult } | undefined) => {
        skipped = data?.printBatch?.skipped ?? [];
        return data?.printBatch?.url;
      },
      loadingTitle: `Preparing ${refs.length} document${refs.length === 1 ? '' : 's'}…`,
      errorMessage: 'None of the ticked documents could be printed.',
    });
    if (skipped.length > 0) {
      toast.error(`Not printed (not found or not yours to print): ${skipped.map(labelOf).join(', ')}`);
    }
  };

  return { print, printing };
}
