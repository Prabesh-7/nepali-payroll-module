"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, RefreshCw, X } from "lucide-react";

import ConfirmDeactivateDialog from "@/components/employees/ConfirmDeactivateDialog";
import EmployeeFilters from "@/components/employees/EmployeeFilters";
import EmployeeFormDialog from "@/components/employees/EmployeeFormDialog";
import EmployeeSummary from "@/components/employees/EmployeeSummary";
import EmployeeTable from "@/components/employees/EmployeeTable";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PayrollScopeReport from "@/components/payroll/PayrollScopeReport";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  createEmployee,
  deactivateEmployee,
  listEmployees,
  updateEmployee,
} from "@/app/services/employeeService";
import type {
  Employee,
  EmployeeCreateInput,
  EmployeeUpdateInput,
  EmploymentFilter,
  UserRole,
} from "@/lib/types/employee";

type ApiStatus = "checking" | "connected" | "offline";
type WorkspaceSection = "employees" | "payroll";
type EmployeeSubmission = EmployeeCreateInput | EmployeeUpdateInput;

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function Home() {
  const [role, setRole] = useState<UserRole>("admin");
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("employees");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employmentFilter, setEmploymentFilter] =
    useState<EmploymentFilter>("all");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | undefined>();
  const [employeeToDeactivate, setEmployeeToDeactivate] =
    useState<Employee | null>(null);

  const loadEmployees = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const data = await listEmployees({
          role,
          employmentType: employmentFilter,
          includeInactive: role === "admin" && includeInactive,
          signal,
        });
        if (signal?.aborted) return;
        setEmployees(data);
        setApiStatus("connected");
      } catch (loadError) {
        if (signal?.aborted) return;
        setApiStatus("offline");
        setError(messageFrom(loadError));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [employmentFilter, includeInactive, role],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadEmployees(controller.signal);
    return () => controller.abort();
  }, [loadEmployees]);

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return employees;
    return employees.filter((employee) =>
      [
        employee.employee_code,
        employee.name,
        employee.department,
        employee.designation,
      ].some((value) => value.toLocaleLowerCase().includes(term)),
    );
  }, [employees, search]);

  function changeRole(nextRole: UserRole) {
    setRole(nextRole);
    setActiveSection("employees");
    setIncludeInactive(false);
    setFormOpen(false);
    setEditingEmployee(undefined);
    setEmployeeToDeactivate(null);
    setNotice("");
  }

  function openCreateForm() {
    setEditingEmployee(undefined);
    setFormOpen(true);
    setError("");
  }

  function openEditForm(employee: Employee) {
    setEditingEmployee(employee);
    setFormOpen(true);
    setError("");
  }

  async function saveEmployee(input: EmployeeSubmission) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if ("allowances" in input) {
        if (editingEmployee) {
          throw new Error("Cannot replace an employee record with create data");
        }
        await createEmployee(input, role);
        setNotice("Employee record created successfully.");
      } else {
        if (!editingEmployee) {
          throw new Error("Employee record is missing for this update");
        }
        await updateEmployee(editingEmployee.id, input, role);
        setNotice("Employee record updated successfully.");
      }
      setFormOpen(false);
      setEditingEmployee(undefined);
      await loadEmployees();
    } catch (saveError) {
      setError(messageFrom(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeactivation() {
    if (!employeeToDeactivate) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await deactivateEmployee(employeeToDeactivate.id, role);
      setNotice(`${employeeToDeactivate.name} was moved to inactive records.`);
      setEmployeeToDeactivate(null);
      await loadEmployees();
    } catch (deactivationError) {
      setError(messageFrom(deactivationError));
    } finally {
      setSaving(false);
    }
  }

  async function reactivateEmployee(employee: Employee) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const update: EmployeeUpdateInput = { is_active: true };
      await updateEmployee(employee.id, update, role);
      setNotice(`${employee.name} is active again.`);
      await loadEmployees();
    } catch (reactivationError) {
      setError(messageFrom(reactivationError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <WorkspaceShell
      role={role}
      apiStatus={apiStatus}
      section={activeSection}
      onRoleChange={changeRole}
      onSectionChange={setActiveSection}
    >
      <div
        className={activeSection === "employees" ? "space-y-6" : "hidden"}
        id="employees"
      >
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
              People operations
            </p>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
                Employee directory
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage employee profiles and their payroll identity details.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => void loadEmployees()}
              disabled={loading}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </Button>
            {role === "admin" && (
              <Button onClick={openCreateForm}>
                <Plus aria-hidden="true" />
                Add employee
              </Button>
            )}
          </div>
        </section>

        <Alert className="border-sky-200 bg-sky-50 text-sky-950 [&>svg]:text-sky-700">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Demo role switch</AlertTitle>
          <AlertDescription className="text-sky-900">
            This demonstrates employee-safe responses; it is not an authentication
            system.
          </AlertDescription>
        </Alert>

        {error && (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Unable to complete the request</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadEmployees()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {notice && !error && (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950 [&>svg]:text-emerald-700">
            <CheckCircle2 aria-hidden="true" />
            <AlertTitle>Update complete</AlertTitle>
            <AlertDescription className="flex items-center justify-between gap-3 text-emerald-900">
              <span>{notice}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setNotice("")}
                aria-label="Dismiss notification"
              >
                <X aria-hidden="true" />
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <EmployeeSummary employees={employees} />

        <Card className="overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b px-4 py-4 sm:px-6">
            <div className="space-y-1">
              <CardTitle className="text-base">All employees</CardTitle>
              <p className="text-sm text-muted-foreground">
                {loading
                  ? "Loading employee records…"
                  : `${filteredEmployees.length} record${filteredEmployees.length === 1 ? "" : "s"} shown`}
              </p>
            </div>
            <span className="hidden text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground sm:inline">
              People records
            </span>
          </CardHeader>

          <EmployeeFilters
            search={search}
            employmentFilter={employmentFilter}
            includeInactive={includeInactive}
            role={role}
            onSearchChange={setSearch}
            onEmploymentFilterChange={setEmploymentFilter}
            onIncludeInactiveChange={setIncludeInactive}
          />

          {loading && employees.length === 0 ? (
            <CardContent className="flex items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
              <span className="size-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              Connecting to the employee database…
            </CardContent>
          ) : (
            <EmployeeTable
              employees={filteredEmployees}
              role={role}
              onEdit={openEditForm}
              onDeactivate={setEmployeeToDeactivate}
              onReactivate={reactivateEmployee}
            />
          )}

          <footer className="flex flex-col gap-1 border-t bg-muted/20 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>
              {role === "admin"
                ? "Employee records are stored in the local payroll database."
                : "Read-only employee view · secret salary fields are not returned."}
            </span>
            <span>Currency · NPR</span>
          </footer>
        </Card>
      </div>

      {role === "admin" && (
        <div
          className={activeSection === "payroll" ? "space-y-6" : "hidden"}
          id="payroll"
        >
          <PayrollScopeReport role={role} />
        </div>
      )}

      {formOpen && role === "admin" && (
        <EmployeeFormDialog
          employee={editingEmployee}
          role={role}
          submitting={saving}
          error={error}
          onClose={() => {
            setFormOpen(false);
            setEditingEmployee(undefined);
          }}
          onSubmit={saveEmployee}
        />
      )}

      {employeeToDeactivate && role === "admin" && (
        <ConfirmDeactivateDialog
          employeeName={employeeToDeactivate.name}
          submitting={saving}
          onCancel={() => setEmployeeToDeactivate(null)}
          onConfirm={() => void confirmDeactivation()}
        />
      )}
    </WorkspaceShell>
  );
}
