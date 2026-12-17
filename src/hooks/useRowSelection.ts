"use client";

import { useCallback, useMemo, useState } from 'react';

/**
 * Ticked rows of a list, for bulk actions (audit 2026-12-16, items 16-17): Loans list approvals,
 * OPEX replenishments, General Voucher and SOA printing. Keyed by row id, kept in the order ticked,
 * and kept across pages of a server-paginated list (the bar's count says so), up to `max`: a box
 * that would pass the cap does nothing, and the bar shows "12 of 30" before it is reached.
 */
export interface RowSelection<T> {
  /** The ticked rows, in the order ticked. */
  rows: T[];
  count: number;
  max: number;
  full: boolean;
  isTicked: (row: T) => boolean;
  toggle: (row: T) => void;
  /** Tick every eligible row given (this page), up to the cap; untick them all when all are ticked. */
  togglePage: (rows: T[]) => void;
  /** Keep only these ids ticked (e.g. the ones that failed, for a retry). */
  keepOnly: (ids: string[]) => void;
  clear: () => void;
}

export function useRowSelection<T>(idOf: (row: T) => string, max: number): RowSelection<T> {
  const [rows, setRows] = useState<T[]>([]);
  const ids = useMemo(() => new Set(rows.map(idOf)), [rows, idOf]);

  const isTicked = useCallback((row: T) => ids.has(idOf(row)), [ids, idOf]);

  const toggle = useCallback((row: T) => {
    setRows((current) => {
      const id = idOf(row);
      if (current.some((r) => idOf(r) === id)) return current.filter((r) => idOf(r) !== id);
      return current.length >= max ? current : [...current, row];
    });
  }, [idOf, max]);

  const togglePage = useCallback((page: T[]) => {
    setRows((current) => {
      const ticked = new Set(current.map(idOf));
      if (page.length > 0 && page.every((r) => ticked.has(idOf(r)))) {
        const pageIds = new Set(page.map(idOf));
        return current.filter((r) => !pageIds.has(idOf(r)));
      }
      const added = page.filter((r) => !ticked.has(idOf(r))).slice(0, Math.max(0, max - current.length));
      return [...current, ...added];
    });
  }, [idOf, max]);

  const keepOnly = useCallback((keep: string[]) => {
    const wanted = new Set(keep);
    setRows((current) => {
      const next = current.filter((r) => wanted.has(idOf(r)));
      return next.length === current.length ? current : next;
    });
  }, [idOf]);

  const clear = useCallback(() => setRows([]), []);

  return { rows, count: rows.length, max, full: rows.length >= max, isTicked, toggle, togglePage, keepOnly, clear };
}
