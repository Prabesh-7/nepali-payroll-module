"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, X } from "lucide-react";

import ConfirmDeactivateDialog from "@/components/employees/ConfirmDeactivateDialog";
import EmployeeFilters from "@/components/employees/EmployeeFilters";
import EmployeeFormDialog from "@/components/employees/EmployeeFormDialog";
import EmployeeSummary from "@/components/employees/EmployeeSummary";
import EmployeeTable from "@/components/employees/EmployeeTable";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import { useWorkspaceRole } from "@/components/layout/WorkspaceRoleProvider";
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
} from "@/lib/types/employee";

type EmployeeSubmission = EmployeeCreateInput | EmployeeUpdateInput;

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function EmployeeDirectory() {
  const { role } = useWorkspaceRole();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employmentFilter, setEmploymentFilter] =
    useState<EmploymentFilter>("all");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      } catch (loadError) {
        if (signal?.aborted) return;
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
    <WorkspaceShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Employee directory
          </h1>
          {role === "admin" && (
            <Button onClick={openCreateForm}>
              <Plus aria-hidden="true" />
              Add employee
            </Button>
          )}
        </section>

        {error && !formOpen && (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Unable to complete the request</AlertTitle>
            <AlertDescription>
              {error}
            </AlertDescription>
          </Alert>
        )}
        {notice && !error && (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950 [&>svg]:text-emerald-700">
            <CheckCircle2 aria-hidden="true" />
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

        <Card className="gap-0 overflow-hidden border-border/80 py-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <CardTitle className="text-base">All employees</CardTitle>
              <span className="text-sm text-muted-foreground">
                {loading
                  ? "Loading employee records…"
                  : `${filteredEmployees.length} record${filteredEmployees.length === 1 ? "" : "s"} shown`}
              </span>
            </div>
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
              Loading employees…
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
        </Card>
      </div>

      {formOpen && role === "admin" && (
        <EmployeeFormDialog
          employee={editingEmployee}
          role={role}
          submitting={saving}
          error={error}
          onClose={() => {
            setFormOpen(false);
            setEditingEmployee(undefined);
            setError("");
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
