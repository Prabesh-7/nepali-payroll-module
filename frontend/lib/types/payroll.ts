import type { EmploymentType } from "@/lib/types/employee";

export type PayrollScope = "all" | EmploymentType;

export interface PayrollRun {
  id: number;
  period: string;
  fiscal_year: string;
  scope: PayrollScope;
  status: string;
  created_at: string;
}

export interface PayrollSlip {
  id: number;
  employee_id: number;
  period: string;
  fiscal_year: string;
  employee: {
    employee_code: string;
    name: string;
    employment_type: EmploymentType;
  };
  deductions: Array<{
    name: string;
    amount: string;
  }>;
  employee_ssf: string;
  income_tax: string;
  net_pay: string;
}

export interface PayrollRunReport {
  run: PayrollRun;
  slips: PayrollSlip[];
}

export interface PayrollCostEmployee {
  employee_id: number;
  employee_code: string;
  name: string;
  secret_salary: string;
  employer_ssf: string;
  total_employer_cost: string;
}

export interface PayrollCostReport {
  run_id: number;
  period: string;
  fiscal_year: string;
  scope: PayrollScope;
  employees: PayrollCostEmployee[];
  total_employer_cost: string;
}

export interface EmployeePayslip {
  id: number;
  employee_id: number;
  period: string;
  fiscal_year: string;
  employee: {
    employee_code: string;
    name: string;
    department: string;
    designation: string;
    employment_type: EmploymentType;
  };
  earnings: PayrollSlipLine[];
  deductions: PayrollSlipLine[];
  gross_earnings: string;
  taxable_income: string;
  employee_ssf: string;
  income_tax: string;
  security_fund: string;
  advance_repayment: string;
  net_pay: string;
}

export interface PayrollSlipLine {
  id: number;
  line_type: "earning" | "deduction";
  name: string;
  amount: string;
  taxable: boolean;
}

export interface PayrollRunInput {
  period: string;
  fiscal_year: string;
  scope: PayrollScope;
  overtime: OvertimeInput[];
}

export interface OvertimeInput {
  employee_id: number;
  hours: string;
  hourly_rate: string;
  multiplier: string;
}
