import {
  generateMonthlySchedule,
  generateSemiMonthlySchedule,
  generateThriceMonthlySchedule,
  generateTwiceMonthOtherWeekSchedule,
  generateWeeklySchedule,
} from '@/utils/effectivityDateUtils';
import { BorrLoanRowData } from '@/utils/DataTypes';

/**
 * The due dates for a bulk approval (audit 2026-12-16, item 16a). Same generator and same arguments
 * as single approve's TabForms (app/loans-list/components/TabForm), so a loan approved in bulk gets
 * the dates it would get on its own page: Once a month (OnceAMonth), Twice a month (TwiceAMonth),
 * Thrice a month (ThriceAMonth), Day of the week at four a month (DayOfTheWeek), Twice a month other
 * week (TwiceAMonthOtherWeek). Manual Date is typed per loan, so it is not offered in bulk.
 * Change a TabForm's arguments and this file changes with it.
 */
export type BulkPattern = 'once_a_month' | 'twice_a_month' | 'thrice_a_month' | 'day_of_the_week' | 'twice_a_month_oth_week';

export const BULK_PATTERNS: { key: BulkPattern; label: string }[] = [
  { key: 'once_a_month', label: 'Once a month' },
  { key: 'twice_a_month', label: 'Twice a month' },
  { key: 'thrice_a_month', label: 'Thrice a month' },
  { key: 'day_of_the_week', label: 'Day of the week' },
  { key: 'twice_a_month_oth_week', label: 'Twice a month (other week)' },
];

export interface PatternSettings {
  pattern: BulkPattern | null;
  refDate: Date | null;
  /** Day(s) of the month: one for monthly and other-week, two for twice, three for thrice. */
  days: number[];
  /** 1 (Mon) to 6 (Sat), for Day of the week. */
  weekday: number | null;
}

export interface LoanPlan {
  loan: BorrLoanRowData;
  /** MM/dd/yyyy, as saveLoanSchedule reads them; exactly what the review shows and the server gets. */
  dates: string[];
}

/** term + addon terms, read as single approve reads them (Number(loan.term) + Number(loan.addon_terms)). */
export const termsOf = (loan: BorrLoanRowData): number => Number(loan.term) + Number(loan.addon_terms);

/** A For Approval loan with a term can be scheduled in bulk. */
export const canBulkApprove = (loan: BorrLoanRowData): boolean => {
  const terms = termsOf(loan);
  return loan.status === 0 && Number.isFinite(terms) && terms > 0;
};

const validDay = (n: number) => Number.isInteger(n) && n >= 1 && n <= 31;
const distinctDays = (days: number[], count: number) =>
  days.length === count && days.every(validDay) && new Set(days).size === count;

/** The checks each TabForm makes before it generates; null when the pattern is not complete yet. */
function ready(s: PatternSettings): boolean {
  if (!s.pattern || !s.refDate) return false;
  switch (s.pattern) {
    case 'once_a_month':
    case 'twice_a_month_oth_week': return s.days.length === 1 && validDay(s.days[0]);
    case 'twice_a_month': return distinctDays(s.days, 2);
    case 'thrice_a_month': return distinctDays(s.days, 3);
    case 'day_of_the_week': return s.weekday !== null;
  }
}

function datesFor(s: PatternSettings, terms: number): string[] {
  const ref = s.refDate as Date;
  const [d1, d2, d3] = s.days;
  switch (s.pattern) {
    case 'once_a_month': return generateMonthlySchedule(ref, d1, terms);
    case 'twice_a_month': return generateSemiMonthlySchedule(ref, d1, d2, terms);
    case 'thrice_a_month': return generateThriceMonthlySchedule(ref, d1, d2, d3, terms);
    case 'day_of_the_week': return generateWeeklySchedule(ref, s.weekday as number, terms * 4);
    case 'twice_a_month_oth_week': return generateTwiceMonthOtherWeekSchedule(ref, d1, terms);
    default: return [];
  }
}

/** One plan per ticked loan, each from its own term; null until the pattern is complete. */
export function planFor(loans: BorrLoanRowData[], s: PatternSettings): LoanPlan[] | null {
  if (!ready(s)) return null;
  return loans.map((loan) => ({ loan, dates: datesFor(s, termsOf(loan)) }));
}

/** "01/15/2027" → "2027-01-15", for formatDay. */
export const toYmd = (mdY: string): string => {
  const [m, d, y] = mdY.split('/');
  return `${y}-${m}-${d}`;
};
