import { apiRequest } from "@/app/services/apiClient";
import { endPoints } from "@/lib/endPoints";
import type {
  Employee,
  EmployeeCreateInput,
  EmployeeUpdateInput,
  EmploymentFilter,
  UserRole,
} from "@/lib/types/employee";

interface ListEmployeesOptions {
  role: UserRole;
  employmentType: EmploymentFilter;
  includeInactive: boolean;
  signal?: AbortSignal;
}

export function listEmployees({
  role,
  employmentType,
  includeInactive,
  signal,
}: ListEmployeesOptions): Promise<Employee[]> {
  const url = new URL(endPoints.employees.get);
  if (employmentType !== "all") {
    url.searchParams.set("employment_type", employmentType);
  }
  if (includeInactive && role === "admin") {
    url.searchParams.set("include_inactive", "true");
  }

  return apiRequest<Employee[]>(url.toString(), role, { signal });
}

export function createEmployee(
  input: EmployeeCreateInput,
  role: UserRole,
): Promise<Employee> {
  return apiRequest<Employee>(endPoints.employees.get, role, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateEmployee(
  employeeId: number,
  input: EmployeeUpdateInput,
  role: UserRole,
): Promise<Employee> {
  return apiRequest<Employee>(endPoints.employees.byId(employeeId), role, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deactivateEmployee(
  employeeId: number,
  role: UserRole,
): Promise<void> {
  return apiRequest<void>(endPoints.employees.byId(employeeId), role, {
    method: "DELETE",
  });
}
