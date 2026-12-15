// Shared type for react-select dropdown options
export interface SelectOption {
  value: string;
  label: string;
  hidden?: boolean;
}

export interface DataRow {
  id: number;
  branch: string;
  user: {
    name: string;
  };
}

export interface DataRowClientList {
  id: number;
  name: string;
  user_id: number;
  penalty_rate: number;
}
export interface DataRowLoanTypeList {
  id: number;
  name: string;
}

export interface DataFormLoanType {
  id?: number;
  name: string;
  is_active?: boolean;
}

export interface DataRowLoanCodes {
  id: number;
  code: string;
  description: string;
  loan_client_id: number;
  loan_type_id: number;
  loan_client: {
    id: number;
    name: string;
  };
  loan_type: {
    id: number;
    name: string
  }
}
export interface DataFormLoanCodes {
  id: number;
  code: string;
  description: string;
  loan_client_id: number;
  loan_type_id: number;
}
export interface DataRowLoanProducts {
  id: number;
  loan_code_id: number;
  description: string;
  terms: number;
  interest_rate: number;
  udi: number;
  processing: number;
  agent_fee: number;
  insurance: number;
  insurance_fee: number;
  collection: number;
  notarial: number;
  // addon: number;
  base_deduction: number;
  addon_terms: number;
  addon_udi_rate: number;
  user_id: number;
  is_active: number;
  loan_code: DataRowLoanCodes
}
export interface DataFormLoanProducts {
  id: number | '';
  loan_code_id: number | '';
  description: string;
  terms: number | '';
  interest_rate: number | '';
  udi: number | '';
  processing: number | '';
  agent_fee: number | '';
  insurance: number | '';
  insurance_fee: number | '';
  collection: number | '';
  notarial: number | '';
  // addon: number | '';
  user_id: number | '';
  base_deduction: number | '';
  addon_terms: number | '';
  addon_udi_rate: number | '';
  is_active: number | '';
}

export interface DataCompanyFormValues {
  id?: string;
  company_name: string;
  address: string;
  tin: string;
  company_email: string;
  company_website: string;
  phone_no: string;
  mobile_no: string;
  contact_person: string;
  contact_person_no: string;
  contact_email: string;
  company_logo: FileList;
}
export interface User {
  id: string;
  name: string;
  email: string;
  branch_sub_id: number;
  role_id: number;
  /** false = deactivated (cannot sign in). null/absent = active. */
  is_active?: boolean | null;
  branchSub: DataSubBranches
  role: Role;
}
export interface Role {
  id?: string;
  name: string;
  code: number;
}
/** The tier above Branch: FA, FB, FC, FD. */
export interface DataBranchGroup {
  id?: string;
  name: string;
  code: string;
  sort_order?: number;
}
export interface DataBranches {
  id?: string;
  name: string;
  branch_group_id?: number | null;
  user_id: number;
  is_deleted: boolean;
  user: User;
  branch_group?: DataBranchGroup | null;
}
export interface DataSubBranches {
  id?: string;
  branch_id: number;
  code: string;
  name: string;
  address: string;
  contact_no: string;
  head_name: string;
  head_contact: string;
  head_email: string;
  ref_ctr_year: number;
  ref_ctr_month: number;
  ref_ctr_day: number;
  ref_no_length: number;
  ref_current_value: number;
  user_id: number;
  is_deleted: boolean;
  user: User;
  branch: DataBranches;
}
export interface DataRoles {
  id?: string;
  user_id: number;
  code: string;
  name: string;
}
export interface DataFormSubBranches {
  id?: string;
  branch_id: number;
  code: string;
  name: string;
  address: string;
  contact_no: string;
  head_name: string;
  head_contact: string;
  head_email: string;
  ref_ctr_year: number;
  ref_ctr_month: number;
  ref_ctr_day: number;
  ref_no_length: number;
  ref_current_value: number;
  user_id: number;
  is_deleted: boolean;
}
export interface DataFormBranch {
  id: string;
  name: string;
  branch_group_id?: string;
  user_id: number;
}
export interface DataFormUser {
  id: string;
  name: string;
  email: string;
  branch_sub_id: number;
  role_id: number;
  password: string;
  confirm_password: string;
  /** Extra sub-branches granted on top of branch_sub_id. Multi-branch users only. */
  additional_branch_sub_ids?: number[];
  /** Update User only: switching it off deactivates the account. */
  is_active?: boolean;
}
export interface AuthStoreData {
  token: string;
  user: {
    id: number;
    name: string;
    // Add other fields as needed
  };
}
export interface PaginatorInfo {
  total: number;
  currentPage: number;
  lastPage: number;
  perPage: number;
  hasMorePages: boolean;
}
export interface UserPaginator {
  data: User[];
  paginatorInfo: PaginatorInfo;
}

export interface Reference {
  occupation: string;
  name: string;
  contact_no: string;
}
export interface BorrowerInfo {
  // info
  id?: string;
  chief_id: number;
  amount_applied: number;
  purpose: string;
  firstname: string;
  middlename?: string;
  lastname: string;
  terms_of_payment: string;
  residence_address: string;
  is_rent: number;
  other_source_of_inc: string;
  est_monthly_fam_inc: string;
  employment_position: string;
  gender: string;
  photo: string | File | null;
  user_id: number;
  /**
   * Sub-branch the borrower belongs to. For single-branch users this is
   * omitted on create (server uses their home branch); for multi-branch
   * users the form's branch dropdown supplies it.
   */
  branch_sub_id?: number | string;

  //details
  dob: string;
  place_of_birth: string;
  age: number;
  email: string;
  contact_no: string;
  civil_status: string;

  // spouse details
  work_address: string;
  occupation: string;
  fullname: string;
  company: string;
  dept_branch: string;
  length_of_service: string;
  salary: string;
  company_contact_person: string;
  spouse_contact_no: string;

  // work background
  company_borrower_id: number | null;
  employment_number: string;
  area_id: string;
  sub_area_id: string;
  station: string;
  term_in_service: string;
  employment_status: string;
  division: string;
  monthly_gross: number;
  monthly_net: number;
  office_address: string;

  // company information
  employer: string;
  company_salary: string;
  contract_duration: string;

  //reference
  reference: {
    occupation: string;
    name: string;
    contact_no: string;
  }[];
}

export interface DataBorrCompanies {
  id?: string;
  user_id: number;
  name: string;
  address: string;
  contact_person: string;
  contact_no: string;
  contact_email: string;
  is_deleted: boolean;
}
export interface DataChief {
  id?: string;
  user_id: number;
  name: string;
  address: string;
  contact_no: string;
  email: string;
  is_active: number;
  is_deleted: boolean;
}
export interface DataArea {
  id?: string;
  branch_sub_id: number;
  user_id: number;
  name: string;
  description: string;
  is_deleted: boolean;
  sub_area: DataSubArea
  branch_sub: DataSubBranches
}
export interface DataBank {
  id?: string;
  branch_sub_id: string;
  name: string;
  address: string;
  phone: string;
  contact_person: string;
  mobile: string;
  email: string
}
export interface DataBank {
  id?: string;
  branch_sub_id: string;
  name: string;
  address: string;
  phone: string;
  contact_person: string;
  mobile: string;
  email: string
}

export interface DataSubArea {
  id?: string;
  area_id: string;
  name: string;
  is_deleted: boolean;
  area: DataArea
}
/** Good-payer pill value; mirrors the GraphQL `PayerStanding` enum. */
export type PayerStanding = 'GOOD' | 'PROBLEM' | 'NONE';

/** Borrowers-list Payer filter: one standing, or 'all' for no filter. */
export type PayerFilter = 'all' | PayerStanding;

/** Borrowers-list Source filter; mirrors the GraphQL `BorrowerSource` enum, or 'all' for no filter. */
export type BorrowerSourceFilter = 'all' | 'APPLICATION' | 'DIRECT';

/**
 * The application a borrower was made from (Create as borrower, or Link to borrower): Marketing's
 * applicant, through Call Center. Null for a borrower created directly or imported -- those get no
 * Approve / Reject (Rafael 2026-10-23), unless they already have a decision.
 */
export interface BorrowerOrigin {
  application_id: number;
  /** Saan galing; null on an old application without one. */
  channel: LoanApplicationChannel | null;
}

export interface BorrowerRowInfo {
  id?: string;
  user_id: number;
  chief_id: number;
  branch_sub_id: string;
  branch_sub?: DataSubBranches;
  amount_applied: string;
  purpose: string;
  firstname: string;
  middlename?: string;
  lastname: string;
  terms_of_payment: string;
  residence_address: string;
  is_rent: string;
  other_source_of_inc: string;
  est_monthly_fam_inc: string;
  employment_position: string;
  gender: string;
  photo: string;
  is_deleted: string;
  borrower_details: BorrowerDetails;
  borrower_spouse_details: BorrowerSpouseDetails;
  borrower_work_background: BorrowerWorkBackground
  borrower_company_info: BorrowerCompanyInfo;
  borrower_reference: BorrowerReference;
  chief: DataChief
  user: User
  payer_standing?: PayerStanding | null;
  /** The latest Approved / Rejected decision; null before the first one. Only getBorrower asks for it. */
  decision?: BorrowerDecision | null;
  /** The application the borrower was made from; null when created directly. Only getBorrower asks for it. */
  origin?: BorrowerOrigin | null;
  /** The branches an Approve / Reject is written to: this record's first (2026-11-04). Null when not released. */
  decision_branches?: string[] | null;
  /** Why the signed-in user may not approve now (the server's rule: rejected at a branch they cannot work), or null. */
  approve_refusal?: string | null;
  /** Every live record of this person (the original and its branch copies), this one first. Only getBorrower asks for it. */
  branch_records?: BorrowerBranchRecord[] | null;
}

/** One of a person's branch records. id is null when the signed-in user cannot open that branch. */
export interface BorrowerBranchRecord {
  id: number | null;
  branch_name: string;
  is_this: boolean;
  is_original: boolean;
  can_open: boolean;
}

/**
 * A borrower's Approved / Rejected decision (borrower_decisions: one row per decision, the latest is
 * the status). A borrower whose latest decision is Rejected cannot be given a loan: the server refuses
 * every new loan, renewal, approval, PN signing and release until someone approves them again.
 */
export interface BorrowerDecision {
  status: 'approved' | 'rejected';
  /** Required for rejected, optional for approved. */
  reason: string | null;
  /** Manila wall-clock 'Y-m-d H:i:s'. */
  decided_at: string;
}

/**
 * getApplicationNotifications: one bell item. The server decides who gets what (Call Center: every
 * status change and decision; Processing: "now a borrower" on its branches), never the user's own action.
 */
export interface ApplicationNotification {
  /** Stable for one event: the bell remembers which ones it has shown. */
  key: string;
  kind: 'status' | 'decision';
  application_id: number;
  borrower_id: number | null;
  full_name: string;
  branch_name: string | null;
  /** kind status: for_interview | interviewed | declined | borrower_created | borrower_linked. kind decision: approved | rejected. borrower_id is the linked borrower for borrower_linked. */
  status: string;
  /** kind decision only. */
  reason: string | null;
  /** Manila wall-clock 'Y-m-d H:i:s'. */
  at: string;
}
export interface LoanAcctgDetail {
  id: string;
  acctnumber: string;
  debit: string;
  credit: string;
}

export interface AcctgEntryRowData {
  id: string;
  journal_no: string;
  journal_name: string;
  journal_ref: string;
  journal_invoice: string;
  journal_date: string;
  posted_date: string;
  document_no: string;
  reference_no: string;
  journal_desc: string;
  amount: string;
  user_id_posted_by: string;
  user_id_cancelled_by: string;
  is_posted: string;
  is_cancelled: string;
  is_deleted: string;
  acctg_details: LoanAcctgDetail[];
}

export interface BorrowerDetails {
  id?: string;
  dob: string;
  place_of_birth: string;
  age: number;
  email: string;
  contact_no: string;
  civil_status: string;
}
export interface BorrowerSpouseDetails {
  id?: string;
  work_address: string;
  occupation: string;
  fullname: string;
  company: string;
  dept_branch: string;
  length_of_service: string;
  salary: string;
  company_contact_person: string;
  contact_no: string;
}
export interface BorrowerWorkBackground {
  id?: string;
  company_borrower_id: string;
  employment_number: string;
  area_id: string;
  sub_area_id: string;
  station: string;
  term_in_service: string;
  employment_status: string;
  division: string;
  monthly_gross: string;
  monthly_net: string;
  office_address: string;
  area: DataArea
}
export interface BorrowerCompanyInfo {
  id?: string;
  employer: string;
  salary: string;
  contract_duration: string;
}
export interface BorrowerReference {
  forEach(arg0: (ref: any, index: any) => void): unknown;
  id?: string;
  occupation: string;
  name: string;
  contact_no: string;
}
export interface BorrAttachmentsFormValues {
  id?: string;
  borrower_id: number;
  user_id: string;
  name: string;
  file_type: string;
  file_path: string;
  is_deleted: string;
  file: FileList;
}
export interface BorrAttachmentsRowData {
  id?: string;
  borrower_id: number;
  user_id: string;
  name: string;
  file_type: string;
  file_path: string;
  is_deleted: string;
}

export interface BorrCoMakerFormValues {
  id?: string;
  borrower_id: number;
  user_id: number;
  name: string;
  relationship: string;
  marital_status: string;
  address: string;
  birthdate: string;
  contact_no: string;
  is_deleted: string;
}
export interface BorrCoMakerRowData {
  id?: string;
  borrower_id: number;
  user_id: number;
  name: string;
  relationship: string;
  marital_status: string;
  address: string;
  birthdate: string;
  contact_no: string;
  is_deleted: string;
}

export interface DataRowLoanDetails {
  id: string;
  user_id: string;
  loan_id: string;
  description: string;
  debit: string;
  credit: string;
  account_id: string;
}

export interface DataRowLoanPayments {
  id: string;
  description: string;
  amount: number;
  loan_schedule_id: string;
  loan_udi_schedule_id: string;
  trans_date: string;
  journal_ref: string;
  account_id: string;
  is_deleted: string;
  /** "LASTNAME, FIRSTNAME"; only getCollectionEntry selects it. */
  borrower_name?: string | null;
}

export interface DataRowLoanSchedules {
  id: string;
  user_id: string;
  loan_id: string;
  amount: number;
  due_date: string;
  /** What the payments settled of this instalment (Payment Posting's getLoanSchedule only); null elsewhere. */
  paid_amount?: string | null;
  /** Penalty on this paid installment charged at the loan's last due (option B, 2026-11-23); getLoanSchedule only. */
  carried_penalty?: string | null;
  loan_payments: DataRowLoanPayments[];
  is_deleted: string;
}
export interface DataRowLoanUdiSchedules {
  id: string;
  user_id: string;
  loan_id: string;
  amount: string;
  due_date: string;
  is_deleted: string;
}
export interface DataRowLoanUdiSchedules {
  id: string;
  user_id: string;
  loan_id: string;
  amount: string;
  due_date: string;
  is_deleted: string;
}
export interface LoanBankFormValues {
  id?: number;
  loan_id: number;
  account_name: string;
  // Strings at runtime on every path (select options, saved details, pre-fill);
  // InputLoanBankDetails declares them String.
  surrendered_bank_id: string;
  issued_bank_id: string;
  surrendered_acct_no: string;
  issued_acct_no: string;
  surrendered_pin: string;
  issued_pin: string;
  is_deleted: number;
  created_at?: string;
  updated_at?: string;
}
export interface PreviousLoanBankDetails {
  loan_ref: string | null;
  account_name: string | null;
  surrendered_bank_id: string | null;
  issued_bank_id: string | null;
  surrendered_acct_no: string | null;
  issued_acct_no: string | null;
}
export interface BorrLoanRowData {
  id: string;
  branch_sub_id: number;
  borrower_id: number;
  user_id: number;
  loan_product_id: number; 
  loan_ref: string;
  term: string;
  monthly: string;
  status: number;
  is_pn_signed: number;
  pn_amount: string;
  loan_proceeds: string;
  pn_balance: string;
  udi_balance: string;
  addon_terms: string;
  addon_amount: string;
  addon_udi: string;
  addon_total: string;
  is_deleted: number;
  created_at: string;
  approved_date: string;
  released_date: string;
  bank_id: string;
  check_no: string;
  is_closed: string;
  /** Late-payment penalty rule (getLoanSchedule only): paid on/after this date, more than penalty_grace_days late. */
  penalty_from?: string | null;
  penalty_grace_days?: number | null;
  loan_product: DataRowLoanProducts;
  loan_details: DataRowLoanDetails[];
  loan_schedules: DataRowLoanSchedules[];
  loan_udi_schedules: DataRowLoanUdiSchedules[];
  loan_bank_details: LoanBankFormValues;
  /** Step 3 pre-fill from the borrower's latest other loan; never has PINs. Single-loan query only. */
  previous_bank_details?: PreviousLoanBankDetails | null;
  borrower: BorrowerRowInfo;
  acctg_entry: AcctgEntryRowData;
  /** Anything still booked under the loan_ref, payments too: the server then refuses Delete. */
  booked_entries_exists?: boolean | null;
  branch_sub: DataSubBranches;
  user: User;
  custom_status: string;
}

export interface BorrLoanFormValues {
  id: string;
  branch_sub_id: number;
  borrower_id: number;
  user_id: number;
  loan_product_id: number; 
  term: string;
  pn_amount: string;
  loan_amount: string;
  pn_balance: string;
  udi_balance: string;
  is_deleted: number;
  ob: string;
  penalty: string;
  rebates: string;
  renewal_details: DataRenewalReqData[]
}

export interface BorrLoanComputationValues {
  borrower_id: number;
  loan_amount: string;
  branch_sub_id: string;
  loan_product_id: string;
  ob: string;
  penalty: string;
  rebates: string;
  renewal_loan_id: string;
  renewal_details: DataRenewalReqData[]
}

export interface ObjDeductions {
  udi: string;
  processing: string;
  agent_fee: string;
  collection: string;
  notarial: string;
  insurance_fee: string;
}

export interface ObjDeductionsRate {
  udi: string;
  processing: string;
  agent_fee: string;
  collection: string;
}

export interface BorrLoanComputationRes {
  deductions: ObjDeductions;
  deduction_rate: ObjDeductionsRate;
  total_deductions: string;
  loan_proceeds: string;
  terms: string;
  pn: string;
  monthly_amort: string;
  ob: string;
  rebates: string;
  penalty: string;
  /** Renewed loans' penalty charged at the last due, taken from the proceeds (server's figure, option B). */
  carried_penalty?: string | null;
  new_loan_proceeds: string;
}
export interface LoanReleaseFormValues {
  id?: string;
  bank_id: string;
  released_date: Date | undefined;
  check_no: string;
}
export interface CollectionFormValues {
  loan_schedule_id: string;
  loan_udi_schedule_id: string;
  collection: string;
  penalty: string;
  bank_charge: string;
  ap_refund: string;
  interest: string;
  ua_sp: string;
  commission_fee: string;
  collection_date: string;
  user_id: string;
}
export interface OtherCollectionFormValues {
  loan_schedule_id: string;
  loan_udi_schedule_id: string;
  collection: string;
  penalty: string;
  bank_charge: string;
  ap_refund: string;
  interest: string;
  commission_fee: string;
  collection_date: string;
  payment_ua_sp: string;
  penalty_ua_sp: string;
  advanced_payment: string;
  user_id: string;
}
export interface CustomerLedgerData {
  loan_id: string;
  loan_schedule_id: string;
  due_date: string;
  date_paid: string;
  debit: string;
  credit: string;
  running_balance: string;
  collection: string;
  ap_refund: string;
  ua_sp: string;
  bank_charge: string;
  penalty: string;
  udi: string;
  payment_ua_sp: string;
  penalty_ua_sp: string;
  advance_payment: string;
  /** Penalty on this paid installment charged at the loan's last due (option B, 2026-11-23); not in running_balance. */
  carried_penalty?: string | null;
}
export interface DataRowCollectionList {
  date_paid: string;
  action: string;
  refno: string;
  borrower: string;
  monthly: string;
  collection: string;
  rebates: string;
  ua_sp: string;
  payment_ua_sp: string;
  advance_payment: string;
  bank_charge: string;
  ap_or_refund: string;
}
export interface DataChartOfAccountList {
  id: string;
  user_id: string;
  branch_sub_id: string;
  account_name: string;
  number: string;
  description: string;
  balance: string;
  is_debit: string;
  parent_account_id: string;
  is_active: boolean;
  branch_sub: DataSubBranches;
  subAccounts: DataChartOfAccountList[];
}
/** The Chart of Accounts page's group view (FA/FB/FC/FD); display only. */
export interface DataCoaGroupView {
  /** The caller's group code, or null when they have none (Owner): nothing is hidden. */
  group_code: string | null;
  hidden_account_ids: string[];
}
export interface DataReLsRenewal {
  ua_sp: DataReLsRenewalDetails[];
  ob: DataReLsRenewalDetails[];
}
export interface DataReLsRenewalDetails {
  amount: String;
  due_date: String;
  loan_schedule_id: String;
}
export interface DataRenewalData {
  [x: string]: any;
  loan_ref: string;
  pn_balance: string;
  loan_schedules: DataReLsRenewal[];
}
export interface DataRenewalReqData {
  amount: string;
  dueDate: string;
  loan_ref: string;
  loan_schedule_id: string;
}
export interface DataLoanProceedAcctData {
  user_id: string;
  branch_sub_id: string;
  account_id: string;
  description: string;
  is_deleted: string;
  branch_sub: DataSubBranches;
  account: DataChartOfAccountList;
}
export interface DataAccBalanceSheet {
  assets: DataChartOfAccountList[];
  liabilities: DataChartOfAccountList[];
  equity: DataChartOfAccountList[];
  total_assets: string;
  total_liabilities: string;
  total_equity: string;
}
export interface DataAccIncomeStatement {
  revenues: DataChartOfAccountList[];
  expenses: DataChartOfAccountList[];
  total_revenue: number;
  total_expense: number;
  net_income: number;
}
export interface DataLoanProceedList {
  user_id: string;
  branch_sub_id: string;
  loan_ref: string;
  description: string;
  nr_id: string;
  ob_id: string;
  udi_id: string;
  proc_id: string;
  agent_id: string;
  ins_id: string;
  ins_mfee_id: string;
  col_id: string;
  not_id: string;
  reb_id: string;
  pen_id: string;
  addon_id: string;
  addon_udi_id: string;
  addon_total_id: string;
  cib_id: string;
  coh_id: string;
  rp_id?: string;
  igr_id?: string;
  igp_id?: string;
  atmb_id?: string;
}
export interface RowAcctgDetails {
  acctg_entries_id: string;
  accountLabel: string;
  acctnumber: string;
  debit: string;
  credit: string;
}
export interface RowAcctgEntry {
  id?: String;
  user_id: string;
  journal_date: string;
  vendor_id: string;
  reference_no: string;
  journal_ref: string;
  amount: string;
  journal_name: string;
  check_no: string;
  // Real bank check for loan-release vouchers (loans.check_no); check_no is the
  // auto-generated counter and must not be shown to users. See backend accessor.
  display_check_no?: string;
  journal_desc: string;
  is_cancelled: boolean;
  acctg_details: RowAcctgDetails[];
  vendor: RowVendorsData;
  loan: BorrLoanRowData
  borrower_full_name: string;
  vendor_full_name: string;
  /** The branch the voucher is filed under: a new voucher's choice, or a saved voucher's own. */
  branch_sub_id?: string;
  branch_sub_name: string;
}
export interface RowVendorTypeData {
  id?: string;
  name: string;
  code: string;
}
export interface RowCustCatData {
  id?: string;
  name: string;
}
export interface RowSupCatData {
  id?: string;
  name: string;
}
export interface RowDepartmentsData {
  id?: string;
  name: string;
}
export interface RowVendorsData {
  id?: string;
  vendor_type_id: string;
  customer_category_id: string;
  supplier_category_id: string;
  department_id: string;
  name: string;
  employee_no: string;
  contact_no: string;
  employee_position: string;
  tin: string;
  address: string;
  tax_excempty_date: string;
  remarks: string;
  bill_address: string;
  office_no: string;
  credit_limit: string;
  is_allow_excess_limit: boolean;
  vendor_type: RowVendorTypeData;
  customer_category: RowCustCatData;
  supplier_category: RowSupCatData;
}
export interface DataColListRow {
  loan_id: string;
  description: string;
  loan_schedule_id: string;
  due_date: string;
  trans_date: string;
  loan_ref: string;
  journal_ref: string | null;
  /** "LASTNAME, FIRSTNAME" of the loan's borrower. */
  borrower_name: string | null;
}

export interface DataColEntries {
  interest_income: string;
  bank_charge: string;
  penalty: string;
  user_id: number;
}
export interface DataGLRow {
  account_number: string;
  account_name: string;
  number: string;
  debit: string;
  credit: number;
}
export interface DataTbRow {
  assets: any;
  liabilities: any;
  capital: any;
  revenue: any;
  expenses: any;
}

export interface AuditLogEntry {
  id: string;
  table_name: string;
  operation_type: string;
  record_id: number;
  user_id: number | null;
  new_data: Record<string, any>;
  old_data: Record<string, any> | null;
  changed_by: string | null;
  changed_at: string;
  user: User | null;
}

export interface LoanHistoryPaginator {
  data: AuditLogEntry[];
  paginatorInfo: {
    total: number;
    currentPage: number;
    lastPage: number;
    hasMorePages: boolean;
  };
}

// ---------------------------------------------------------------------------
// Loan applications (/applications) — Google Form intake and walk-ins.
// ---------------------------------------------------------------------------

/** borrower_created: a new applicant made a borrower. borrower_linked: a renewal or additional applicant linked to their existing borrower. */
export type LoanApplicationStatus = 'for_interview' | 'interviewed' | 'declined' | 'borrower_created' | 'borrower_linked';

/** "Saan galing": where an application came from. Keep in sync with LoanApplication::CHANNELS (backend). */
export type LoanApplicationChannel = 'google_form' | 'facebook' | 'tiktok' | 'walk_in' | 'phone' | 'referral';

/** What is applied for (spec 2026-10-21). Keep in sync with LoanApplication::KINDS (backend). */
export type LoanApplicationKind = 'new' | 'renewal' | 'additional';

export interface LoanApplicationRow {
  id: string;
  /** 'pdf': added from one response saved as a PDF, which carries no submission time. */
  source: 'google_form' | 'manual' | 'pdf';
  /** Saan galing. Uploads, pastes and PDFs are 'google_form'; a typed-in application has the one staff picked. */
  channel: LoanApplicationChannel | null;
  /** New applicant, renewal or additional loan: which Google Form it came from, or what staff picked. */
  kind: LoanApplicationKind;
  /** "Y-m-d H:i:s", Manila wall-clock with no zone: the form's timestamp, or when a typed-in or PDF application was saved (until a download or paste of the same response supplies the form's). Null only for a row inserted outside Eloquent. */
  submitted_at: string | null;
  /** The form's branch answer as typed — a location, not a Fuerte branch. */
  location: string | null;
  /** The assigned Fuerte branch; null until someone places the application. */
  branch_sub: { id: string; name: string } | null;
  status: LoanApplicationStatus;
  full_name: string;
  contact_no: string | null;
  /** Money as a string ("2500.00"), never a float. */
  amount_applied: string | null;
  purpose: string | null;
  intake_flags: string[];
  /** Where the applicant ended up, computed by the server (see ApplicationOutcome). */
  outcome: ApplicationOutcome;
  /** The server's words for it: "Rejected by Marketing", "Loan released". */
  outcome_label: string;
  /** Why it was declined; set only while the status is declined. */
  decline_reason: string | null;
}

/**
 * The outcome of an application, by the server's precedence (spec 2026-10-05-applicant-funnel-design.md,
 * part 3): declined, for_interview and interviewed follow the status; the rest is the borrower's fate.
 */
export type ApplicationOutcome =
  | 'declined'
  | 'for_interview'
  | 'interviewed'
  | 'borrower_linked'
  | 'borrower_deleted'
  | 'rejected'
  | 'rejected_with_loan'
  | 'loan_released'
  | 'loan_in_process'
  | 'loan_cancelled'
  | 'approved'
  | 'borrower';

/** One line of an application's Notes panel: its decline, or the latest Approved / Rejected on its borrower. */
export interface ApplicationNote {
  kind: 'declined' | 'borrower_approved' | 'borrower_rejected';
  /** Who acted, by ROLE ("Call Center", "Marketing"), never by name. */
  role_label: string | null;
  /** Manila wall-clock 'Y-m-d H:i:s'. */
  at: string;
  reason: string | null;
}

/** getApplicationFunnel's counts for one group of applications: all of them, or one channel's. */
export interface ApplicationFunnelCounts {
  applied: number;
  became_borrower: number;
  approved: number;
  loan_released: number;
  declined: number;
  rejected: number;
  loan_cancelled: number;
  for_interview: number;
  interviewed: number;
  borrower: number;
  approved_no_loan: number;
  loan_in_process: number;
  rejected_with_loan: number;
  released_without_approval: number;
  borrower_deleted: number;
}

/** getApplicationFunnel: the whole period, and the same counts per Saan galing channel ("unknown" for none). */
export interface ApplicationFunnel {
  total: ApplicationFunnelCounts;
  by_channel: { channel: string; counts: ApplicationFunnelCounts }[];
}

/*
 * One application, whole (getLoanApplication). Its stored form is `details`: six groups
 * shaped like the createLoanApplication input (fuerte-backend/graphql/loanapplication.graphql),
 * with the same field names. A field nobody filled in is null, and so is a group
 * nobody filled in (a Google Form row stores only the few it has), so every field
 * here is nullable. Money is a string ("15000.00"), never a float.
 */

/** details.info: "Borrower Information". `is_rent` is Own (0) or Rent (1). */
export interface LoanApplicationInfo {
  firstname: string | null;
  middlename: string | null;
  lastname: string | null;
  amount_applied: string | null;
  purpose: string | null;
  chief_id: number | null;
  terms_of_payment: string | null;
  residence_address: string | null;
  is_rent: number | null;
  other_source_of_inc: string | null;
  est_monthly_fam_inc: string | null;
  employment_position: string | null;
  gender: string | null;
}

/** details.detail: "Borrower Details". `dob` is Y-m-d. */
export interface LoanApplicationDetail {
  contact_no: string | null;
  email: string | null;
  dob: string | null;
  place_of_birth: string | null;
  age: number | null;
  civil_status: string | null;
}

/** details.spouse */
export interface LoanApplicationSpouse {
  work_address: string | null;
  occupation: string | null;
  fullname: string | null;
  company: string | null;
  dept_branch: string | null;
  length_of_service: string | null;
  salary: string | null;
  company_contact_person: string | null;
  contact_no: string | null;
}

/** details.work: "Work Background". */
export interface LoanApplicationWork {
  company_borrower_id: number | null;
  employment_number: string | null;
  area_id: number | null;
  sub_area_id: number | null;
  station: string | null;
  term_in_service: string | null;
  employment_status: string | null;
  division: string | null;
  monthly_gross: string | null;
  monthly_net: string | null;
  office_address: string | null;
}

/** details.company: "Company Information". */
export interface LoanApplicationCompany {
  employer: string | null;
  salary: string | null;
  contract_duration: string | null;
}

/** One of details.references. `occupation` is the Position column. */
export interface LoanApplicationReference {
  occupation: string | null;
  name: string | null;
  contact_no: string | null;
}

export interface LoanApplicationDetails {
  info: LoanApplicationInfo | null;
  detail: LoanApplicationDetail | null;
  spouse: LoanApplicationSpouse | null;
  work: LoanApplicationWork | null;
  company: LoanApplicationCompany | null;
  references: LoanApplicationReference[] | null;
}

/** One question of the Google Form and the answer given, in the order asked. */
export interface LoanApplicationAnswer {
  question: string;
  answer: string;
}

/** getLoanApplication: the list's row, plus the ids, when it was saved, the stored form and the Google Form's answers. */
export interface LoanApplicationRecord extends LoanApplicationRow {
  /** The assigned Fuerte branch's id (`branch_sub` has its name). */
  branch_sub_id: number | null;
  /** Set once the application has become a borrower. */
  borrower_id: number | null;
  /** A renewal or additional application's existing borrower, once linked (status borrower_linked). */
  linked_borrower_id: number | null;
  /** When the row was saved. */
  created_at: string | null;
  /** Never null itself: an application with no stored form has an object whose groups are all null. */
  details: LoanApplicationDetails;
  /** Empty for an application typed in by staff. */
  form_answers: LoanApplicationAnswer[];
  /**
   * True when the application has Google's exact time of the response (it has a key: from the
   * download, or a Sheet paste that showed the time). False for a date-only paste, a PDF or a typed-in
   * one. Either way staff who may edit a Google Form application can correct its date (2026-10-14);
   * a timed one keeps its time of day. The Date applied hint is worded by it.
   */
  exact_time: boolean;
  /** Whether the user may edit it now: false once it is a borrower, and for Marketing on another branch's application (view only). */
  can_edit: boolean;
  /** The latest decision on the borrower made from it; null until there is one (or no borrower yet). */
  borrower_decision: BorrowerDecision | null;
  /** The decline (while declined) and the borrower's latest decision, for the Notes panel; in no set order. */
  notes: ApplicationNote[];
  /** The History tab: who changed what, newest first (2026-10-14). The page reads a missing one as none. */
  history?: ApplicationHistoryEntry[];
  /**
   * A new applicant's application whose person the branch created directly meanwhile: Link to
   * borrower would find the one borrower it may claim (2026-10-23). A missing one reads as no.
   */
  has_linkable_borrower?: boolean;
  /**
   * Why Link to borrower would refuse the signed-in user that borrower (another branch they may not
   * move it to, a pending deletion), or null when it would go through (review 2026-11-04).
   */
  link_refusal?: string | null;
}

/** One field a History line changed: from / to as stored (a branch's name, a 'Y-m-d H:i:s' time, a status key), null when blank. */
export interface ApplicationHistoryChange {
  field: string;
  from: string | null;
  to: string | null;
}

/** One line of the application page's History tab. */
export interface ApplicationHistoryEntry {
  /** added | joined | edited | status | converted | system_fix (a string: a newer server may send another). */
  kind: string;
  /** Manila wall-clock 'Y-m-d H:i:s'. */
  at: string;
  /** The person's name and role ("Call Center"); both null for a system change. */
  actor_name: string | null;
  actor_role: string | null;
  /** How it came in, on an added line: upload | paste | pdf | typed | google_form. */
  via: string | null;
  /** Why a system change was made. */
  note: string | null;
  changes: ApplicationHistoryChange[];
}

/**
 * getLoanApplicationBorrowerMatch: whether the applicant already has a borrower in Fuerte, found by the
 * New Borrower name check (the application's first and last name, and its mobile number) across ALL
 * branches. The `my*` fields are what sits in the user's own branches, by branch name and count; the
 * rest is the other branches, by branch name only. A repeat applicant is a fraud signal for staff: it
 * warns and never blocks. Call Center gets it too: it has no branches, so every match is "elsewhere".
 */
export interface LoanApplicationBorrowerMatch {
  existsInMyBranches: boolean;
  /** Branch names. */
  myBranches: string[];
  myBranchMatchCount: number;
  myBranchIsProblem: boolean;
  /** The most cut-offs a matching problem account has missed. */
  myBranchWorstCutoffs: number;
  existsElsewhere: boolean;
  /** Branch names. */
  branches: string[];
  isProblem: boolean;
  /** The most cut-offs a matching problem account has missed. */
  worstCutoffsMissed: number;
}

/**
 * getApplicationSourceCounts: how many applications came in by one channel. `channel` is a
 * LoanApplicationChannel or, for applications with none, "unknown" (the backend may return it),
 * so it is typed string.
 */
export interface ApplicationSourceCount {
  channel: string;
  count: number;
}

/** One group of an application input: only the fields that were filled in. Text is text, ids and Age are numbers. */
export type LoanApplicationInputGroup = Record<string, string | number>;

/**
 * updateLoanApplication's `input`: createLoanApplication's without the channel, and the
 * branch optional. Built by toApplicationUpdateInput (src/utils/applicationForm.ts).
 * A section the input leaves out keeps what is stored; one sent empty ({} or []) is cleared.
 */
export interface LoanApplicationUpdateInput {
  /** Included only when a branch is chosen. */
  branch_sub_id?: number;
  /**
   * Y-m-d: the day applied, corrected. Included only when the day was changed in the form, and only
   * for a Google Form application without an exact time (the server refuses it otherwise). It is
   * stored at 00:00.
   */
  submitted_on?: string;
  info: LoanApplicationInputGroup & { firstname: string; lastname: string };
  detail: LoanApplicationInputGroup & { contact_no: string };
  spouse?: LoanApplicationInputGroup;
  work?: LoanApplicationInputGroup;
  company?: LoanApplicationInputGroup;
  references?: LoanApplicationInputGroup[];
}

/** An application an upload, a PDF or a paste has just added: where to open it, and whose it is. */
export interface NewApplicationRef {
  id: number;
  full_name: string;
}

/** POST /api/applications/upload, /pdf and /paste → {status: true, ...this}. */
export interface ApplicationUploadResult {
  added: number;
  already_here: number;
  skipped: { row: number; reason: string }[];
  flagged: { row: number; note: string }[];
  /** What was just added, in the order the input had it (oldest first). Empty when nothing was; an answer without the field is read as empty. */
  new_applications: NewApplicationRef[];
}
