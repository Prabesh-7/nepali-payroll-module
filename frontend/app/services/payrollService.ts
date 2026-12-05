import { apiRequest } from "@/app/services/apiClient";
import { endPoints } from "@/lib/endPoints";
import type {
  PayrollRun,
  PayrollRunInput,
  PayrollRunReport,
  PayrollCostReport,
  PayrollScope,
  EmployeePayslip,
} from "@/lib/types/payroll";
import type { UserRole } from "@/lib/types/employee";

export function listPayrollRuns(
  scope: PayrollScope,
  role: UserRole,
  signal?: AbortSignal,
): Promise<PayrollRun[]> {
  const url = new URL(endPoints.payroll.runs);
  url.searchParams.set("scope", scope);
  return apiRequest<PayrollRun[]>(url.toString(), role, { signal });
}

export function getPayrollRun(
  runId: number,
  role: UserRole,
): Promise<PayrollRunReport> {
  return apiRequest<PayrollRunReport>(
    endPoints.payroll.runById(runId),
    role,
  );
}

export function getPayrollCostReport(
  runId: number,
  role: UserRole,
): Promise<PayrollCostReport> {
  return apiRequest<PayrollCostReport>(
    endPoints.payroll.costReport(runId),
    role,
  );
}

export function getEmployeePayslip(
  slipId: number,
  role: UserRole,
): Promise<EmployeePayslip> {
  return apiRequest<EmployeePayslip>(
    endPoints.payroll.employeeSlipById(slipId),
    role,
  );
}

export function createPayrollRun(
  input: PayrollRunInput,
  role: UserRole,
): Promise<PayrollRunReport> {
  return apiRequest<PayrollRunReport>(endPoints.payroll.runs, role, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
