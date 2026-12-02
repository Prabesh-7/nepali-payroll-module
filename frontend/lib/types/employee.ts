export type EmploymentType = "ssf" | "non_ssf";
export type UserRole = "admin" | "employee";
export type EmploymentFilter = "all" | EmploymentType;

export interface EmployeeAllowance {
  id: number;
  employee_id: number;
  name: string;
  amount: string;
  taxable: boolean;
  active: boolean;
}

export interface EmployeeAdvance {
  id: number;
  employee_id: number;
  amount: string;
  outstanding_balance: string;
  monthly_repayment: string;
  issued_on: string;
  active: boolean;
}

export interface EmployeeReimbursement {
  id: number;
  employee_id: number;
  name: string;
  amount: string;
  frequency: "one_time" | "recurring";
  start_period: string;
  end_period: string | null;
  taxable: boolean;
  active: boolean;
  paid_period: string | null;
}

export interface Employee {
  id: number;
  employee_code: string;
  name: string;
  department: string;
  designation: string;
  employment_type: EmploymentType;
  basic_pay: string;
  joining_date: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  is_active: boolean;
  allowances: EmployeeAllowance[];
  secret_salary?: string;
  advances?: EmployeeAdvance[];
  reimbursements?: EmployeeReimbursement[];
}

export interface AllowanceInput {
  name: string;
  amount: string;
  taxable: boolean;
}

export interface EmployeeCreateInput {
  employee_code: string;
  name: string;
  department: string;
  designation: string;
  employment_type: EmploymentType;
  basic_pay: string;
  joining_date: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  secret_salary: string;
  allowances: AllowanceInput[];
}

export type EmployeeUpdateInput = Partial<
  Omit<EmployeeCreateInput, "allowances">
> & {
  is_active?: boolean;
};
