import type { DeletionRequest } from "@/hooks/useDeletionRequests";
import { ENTITY_LABEL, parseSnapshotLabel } from "./DeletionRequestCard";

/**
 * Which requests "Approve all" / "Reject all" act on (Rafael, 2026-10-13): only the ones on
 * the "Pending for me" tab that the viewer can decide (an approver, and not their own
 * request), exactly as the cards decide `canDecide`. Both act on every type since the
 * 2026-12-16 audit (item 16c); until then "Approve all" left everything but loans and
 * borrowers for a one-by-one review.
 */
export interface BulkScope {
  decidable: DeletionRequest[];
}

export function bulkScope(
  pending: DeletionRequest[],
  isApprover: boolean,
  userId: number | undefined
): BulkScope {
  return { decidable: isApprover ? pending.filter((r) => r.requested_by_user_id !== userId) : [] };
}

/**
 * The order "Approve all" sends ids in: loans first, then borrowers, then every other type,
 * each by ascending id (the server decides in the same order).
 * The server takes 50 ids a call, so screen order (newest first) could put a borrower in
 * one call and its loan in a later one, and the borrower's deletion would fail while it
 * still had a live loan. Loans first means every loan call lands before any borrower call.
 */
export function approvalOrder(requests: DeletionRequest[]): DeletionRequest[] {
  const rank = (r: DeletionRequest) => (r.entity_type === "loan" ? 0 : r.entity_type === "borrower" ? 1 : 2);
  return [...requests].sort((a, b) => rank(a) - rank(b) || Number(a.id) - Number(b.id));
}

const NOUN: Record<string, [string, string]> = {
  loan: ["loan", "loans"],
  borrower: ["borrower", "borrowers"],
  posted_payment: ["posted payment", "posted payments"],
  branch: ["branch", "branches"],
  branch_sub: ["sub-branch", "sub-branches"],
  loan_type: ["loan type", "loan types"],
  loan_application: ["loan application", "loan applications"],
};

const noun = (type: string, count: number): string => {
  const [one, many] = NOUN[type] ?? [type.replace(/_/g, " "), `${type.replace(/_/g, " ")}s`];
  return count === 1 ? one : many;
};

/** "10 deletions", "1 deletion". */
export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Counts by entity type, in the order the types first appear on screen. */
export function countByType(requests: DeletionRequest[]): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>();
  requests.forEach((r) => counts.set(r.entity_type, (counts.get(r.entity_type) ?? 0) + 1));
  return Array.from(counts, ([type, count]) => ({ type, count }));
}

/** "10 loans", "1 borrower". */
export const typePhrase = (type: string, count: number): string => `${count} ${noun(type, count)}`;

/** The kind pill and the record name a card shows, for previews and failure lists. */
export function describeRequest(r: DeletionRequest): { kind: string; label: string } {
  return {
    kind: ENTITY_LABEL[r.entity_type] ?? r.entity_type,
    label: parseSnapshotLabel(r.entity_snapshot, `${r.entity_type} #${r.entity_id}`),
  };
}
