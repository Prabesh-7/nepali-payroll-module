"use client";

import { FormEvent, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type {
  AllowanceInput,
  Employee,
  EmployeeCreateInput,
  EmployeeUpdateInput,
  EmploymentType,
  UserRole,
} from "@/lib/types/employee";
import { employeeFormSchema } from "@/lib/schemas/employee-form";

interface EmployeeFormDialogProps {
  employee?: Employee;
  role: UserRole;
  submitting: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (input: EmployeeCreateInput | EmployeeUpdateInput) => Promise<void>;
}

interface EmployeeDraft {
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
}

function createDraft(employee?: Employee): EmployeeDraft {
  return {
    employee_code: employee?.employee_code ?? "",
    name: employee?.name ?? "",
    department: employee?.department ?? "",
    designation: employee?.designation ?? "",
    employment_type: employee?.employment_type ?? "ssf",
    basic_pay: employee?.basic_pay ?? "",
    joining_date: employee?.joining_date ?? "",
    bank_name: employee?.bank_name ?? "",
    bank_account_name: employee?.bank_account_name ?? "",
    bank_account_number: employee?.bank_account_number ?? "",
    secret_salary: employee?.secret_salary ?? "0.00",
  };
}

const employeeFieldIds: Record<string, string> = {
  employee_code: "employee-code",
  name: "employee-name",
  department: "employee-department",
  designation: "employee-designation",
  employment_type: "employee-employment-type",
  basic_pay: "employee-basic-pay",
  joining_date: "employee-joining-date",
  secret_salary: "employee-secret-salary",
  bank_name: "employee-bank-name",
  bank_account_name: "employee-bank-account-name",
  bank_account_number: "employee-bank-account-number",
};

export default function EmployeeFormDialog({
  employee,
  role,
  submitting,
  error,
  onClose,
  onSubmit,
}: EmployeeFormDialogProps) {
  const [draft, setDraft] = useState(() => createDraft(employee));
  const [allowances, setAllowances] = useState<AllowanceInput[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const isEditing = Boolean(employee);

  function updateField<K extends keyof EmployeeDraft>(
    key: K,
    value: EmployeeDraft[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    clearFieldError(key);
  }

  function clearFieldError(path: string) {
    setFieldErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  }

  function clearAllowanceErrors() {
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([path]) => !path.startsWith("allowances."),
        ),
      ),
    );
  }

  function updateAllowance(
    index: number,
    key: keyof AllowanceInput,
    value: string | boolean,
  ) {
    setAllowances((current) =>
      current.map((allowance, rowIndex) =>
        rowIndex === index ? { ...allowance, [key]: value } : allowance,
      ),
    );
    clearFieldError(`allowances.${index}.${key}`);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const result = employeeFormSchema.safeParse({
      ...draft,
      allowances: isEditing ? undefined : allowances,
    });

    if (!result.success) {
      const errors = result.error.issues.reduce<Record<string, string>>(
        (current, issue) => {
          const path = issue.path.join(".");
          if (path && !current[path]) current[path] = issue.message;
          return current;
        },
        {},
      );
      setFieldErrors(errors);

      const firstPath = Object.keys(errors)[0];
      const allowancePath = /^allowances\.(\d+)\.(name|amount)$/.exec(
        firstPath ?? "",
      );
      const fieldId = allowancePath
        ? `allowance-${allowancePath[2]}-${allowancePath[1]}`
        : employeeFieldIds[firstPath];
      if (fieldId) document.getElementById(fieldId)?.focus();
      return;
    }

    setFieldErrors({});
    const {
      allowances: validatedAllowances = [],
      secret_salary: validatedSecretSalary,
      ...employeeFields
    } = result.data;

    if (isEditing) {
      await onSubmit({
        ...employeeFields,
        ...(role === "admin"
          ? { secret_salary: validatedSecretSalary }
          : {}),
      });
      return;
    }

    await onSubmit({
      ...employeeFields,
      secret_salary: validatedSecretSalary,
      allowances: validatedAllowances,
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto p-0 sm:max-w-3xl"
        showCloseButton={false}
      >
        <DialogHeader className="sticky top-0 z-10 border-b bg-background px-4 py-4 pr-14 sm:px-6 sm:py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <DialogTitle className="text-xl">
                {isEditing ? "Edit employee" : "Add employee"}
              </DialogTitle>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close dialog"
              className="absolute right-4 top-4"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </DialogHeader>

        <form
          className="space-y-6 px-4 py-4 sm:px-6 sm:py-5"
          noValidate
          onSubmit={handleSubmit}
        >
          {error && (
            <div
              className="rounded-md border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </div>
          )}

          <section className="space-y-4">
            <div>
              <h3 className="font-medium">Employee details</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="employee-code">Employee ID</Label>
                <Input
                  id="employee-code"
                  autoFocus
                  required
                  maxLength={32}
                  value={draft.employee_code}
                  onChange={(event) => updateField("employee_code", event.target.value)}
                  placeholder="NP-1001"
                  aria-invalid={Boolean(fieldErrors.employee_code)}
                  aria-describedby={
                    fieldErrors.employee_code ? "employee-code-error" : undefined
                  }
                />
                <FieldError
                  id="employee-code-error"
                  message={fieldErrors.employee_code}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-name">Full name</Label>
                <Input
                  id="employee-name"
                  required
                  maxLength={160}
                  value={draft.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="Employee name"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "employee-name-error" : undefined
                  }
                />
                <FieldError id="employee-name-error" message={fieldErrors.name} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-department">Department</Label>
                <Input
                  id="employee-department"
                  required
                  maxLength={120}
                  value={draft.department}
                  onChange={(event) =>
                    updateField("department", event.target.value)
                  }
                  placeholder="e.g. Finance"
                  aria-invalid={Boolean(fieldErrors.department)}
                  aria-describedby={
                    fieldErrors.department
                      ? "employee-department-error"
                      : undefined
                  }
                />
                <FieldError
                  id="employee-department-error"
                  message={fieldErrors.department}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-designation">Designation</Label>
                <Input
                  id="employee-designation"
                  required
                  maxLength={120}
                  value={draft.designation}
                  onChange={(event) =>
                    updateField("designation", event.target.value)
                  }
                  placeholder="e.g. Finance Officer"
                  aria-invalid={Boolean(fieldErrors.designation)}
                  aria-describedby={
                    fieldErrors.designation
                      ? "employee-designation-error"
                      : undefined
                  }
                />
                <FieldError
                  id="employee-designation-error"
                  message={fieldErrors.designation}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-employment-type">Employment type</Label>
                <Select
                  value={draft.employment_type}
                  onValueChange={(value) =>
                    updateField("employment_type", value as EmploymentType)
                  }
                >
                  <SelectTrigger
                    id="employee-employment-type"
                    aria-label="Employment type"
                    className="w-full"
                    aria-invalid={Boolean(fieldErrors.employment_type)}
                    aria-describedby={
                      fieldErrors.employment_type
                        ? "employee-employment-type-error"
                        : undefined
                    }
                  >
                    <SelectValue>
                      {draft.employment_type === "ssf" ? "SSF registered" : "Non-SSF"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ssf">SSF registered</SelectItem>
                    <SelectItem value="non_ssf">Non-SSF</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError
                  id="employee-employment-type-error"
                  message={fieldErrors.employment_type}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-basic-pay">Monthly basic pay</Label>
                <div className="flex items-center rounded-md border pl-3 focus-within:ring-2 focus-within:ring-ring/50">
                  <span className="text-xs font-medium text-muted-foreground">NPR</span>
                  <Input
                    id="employee-basic-pay"
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.basic_pay}
                    onChange={(event) => updateField("basic_pay", event.target.value)}
                    placeholder="65000.00"
                    className="border-0 shadow-none focus-visible:ring-0"
                    aria-invalid={Boolean(fieldErrors.basic_pay)}
                    aria-describedby={
                      fieldErrors.basic_pay
                        ? "employee-basic-pay-error"
                        : undefined
                    }
                  />
                </div>
                <FieldError
                  id="employee-basic-pay-error"
                  message={fieldErrors.basic_pay}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-joining-date">Joining date</Label>
                <Input
                  id="employee-joining-date"
                  required
                  type="date"
                  value={draft.joining_date}
                  aria-invalid={Boolean(fieldErrors.joining_date)}
                  aria-describedby={
                    fieldErrors.joining_date
                      ? "employee-joining-date-error"
                      : undefined
                  }
                  onChange={(event) =>
                    updateField("joining_date", event.target.value)
                  }
                />
                <FieldError
                  id="employee-joining-date-error"
                  message={fieldErrors.joining_date}
                />
              </div>
              {role === "admin" && (
                <div className="space-y-2">
                  <Label htmlFor="employee-secret-salary">
                    Admin-only secret salary
                  </Label>
                  <div className="flex items-center rounded-md border pl-3 focus-within:ring-2 focus-within:ring-ring/50">
                    <span className="text-xs font-medium text-muted-foreground">NPR</span>
                    <Input
                      id="employee-secret-salary"
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.secret_salary}
                      aria-invalid={Boolean(fieldErrors.secret_salary)}
                      aria-describedby={
                        fieldErrors.secret_salary
                          ? "employee-secret-salary-error"
                          : undefined
                      }
                      onChange={(event) =>
                        updateField("secret_salary", event.target.value)
                      }
                      className="border-0 shadow-none focus-visible:ring-0"
                    />
                  </div>
                  <FieldError
                    id="employee-secret-salary-error"
                    message={fieldErrors.secret_salary}
                  />
                  <p className="text-xs text-muted-foreground">
                    Hidden from employee payslips.
                  </p>
                </div>
              )}
            </div>
          </section>

          <Separator />

          <section className="space-y-4">
            <div>
              <h3 className="font-medium">Bank details</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="employee-bank-name">Bank name</Label>
                <Input
                  id="employee-bank-name"
                  required
                  maxLength={120}
                  value={draft.bank_name}
                  onChange={(event) => updateField("bank_name", event.target.value)}
                  placeholder="Example Bank"
                  aria-invalid={Boolean(fieldErrors.bank_name)}
                  aria-describedby={
                    fieldErrors.bank_name ? "employee-bank-name-error" : undefined
                  }
                />
                <FieldError
                  id="employee-bank-name-error"
                  message={fieldErrors.bank_name}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employee-bank-account-name">Account holder</Label>
                <Input
                  id="employee-bank-account-name"
                  required
                  maxLength={160}
                  value={draft.bank_account_name}
                  onChange={(event) =>
                    updateField("bank_account_name", event.target.value)
                  }
                  placeholder="Name on account"
                  aria-invalid={Boolean(fieldErrors.bank_account_name)}
                  aria-describedby={
                    fieldErrors.bank_account_name
                      ? "employee-bank-account-name-error"
                      : undefined
                  }
                />
                <FieldError
                  id="employee-bank-account-name-error"
                  message={fieldErrors.bank_account_name}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="employee-bank-account-number">Account number</Label>
                <Input
                  id="employee-bank-account-number"
                  required
                  maxLength={64}
                  value={draft.bank_account_number}
                  onChange={(event) =>
                    updateField("bank_account_number", event.target.value)
                  }
                  placeholder="Dummy account number"
                  aria-invalid={Boolean(fieldErrors.bank_account_number)}
                  aria-describedby={
                    fieldErrors.bank_account_number
                      ? "employee-bank-account-number-error"
                      : undefined
                  }
                />
                <FieldError
                  id="employee-bank-account-number-error"
                  message={fieldErrors.bank_account_number}
                />
              </div>
            </div>
          </section>

          {!isEditing ? (
            <>
              <Separator />
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Monthly allowances</h3>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      clearAllowanceErrors();
                      setAllowances((current) => [
                        ...current,
                        { name: "", amount: "", taxable: true },
                      ]);
                    }}
                  >
                    <Plus aria-hidden="true" />
                    Add line
                  </Button>
                </div>
                {allowances.length === 0 ? (
                  <p className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
                    No allowances added.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {allowances.map((allowance, index) => (
                      <div
                        className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_auto_auto]"
                        key={`allowance-${index}`}
                      >
                        <div className="space-y-2">
                          <Label htmlFor={`allowance-name-${index}`}>Name</Label>
                          <Input
                            id={`allowance-name-${index}`}
                            required
                            maxLength={120}
                            value={allowance.name}
                            onChange={(event) =>
                              updateAllowance(index, "name", event.target.value)
                            }
                            placeholder="Transport allowance"
                            aria-invalid={Boolean(
                              fieldErrors[`allowances.${index}.name`],
                            )}
                            aria-describedby={
                              fieldErrors[`allowances.${index}.name`]
                                ? `allowance-${index}-name-error`
                                : undefined
                            }
                          />
                          <FieldError
                            id={`allowance-${index}-name-error`}
                            message={fieldErrors[`allowances.${index}.name`]}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`allowance-amount-${index}`}>Amount (NPR)</Label>
                          <Input
                            id={`allowance-amount-${index}`}
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={allowance.amount}
                            onChange={(event) =>
                              updateAllowance(index, "amount", event.target.value)
                            }
                            placeholder="0.00"
                            aria-invalid={Boolean(
                              fieldErrors[`allowances.${index}.amount`],
                            )}
                            aria-describedby={
                              fieldErrors[`allowances.${index}.amount`]
                                ? `allowance-${index}-amount-error`
                                : undefined
                            }
                          />
                          <FieldError
                            id={`allowance-${index}-amount-error`}
                            message={fieldErrors[`allowances.${index}.amount`]}
                          />
                        </div>
                        <label className="flex h-9 items-center gap-2 text-sm">
                          <Checkbox
                            checked={allowance.taxable}
                            onCheckedChange={(checked) =>
                              updateAllowance(index, "taxable", checked === true)
                            }
                          />
                          Taxable
                        </label>
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          onClick={() => {
                            clearAllowanceErrors();
                            setAllowances((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index),
                            );
                          }}
                          aria-label={`Remove allowance ${index + 1}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              <Separator />
              <section className="space-y-3">
                <div>
                  <h3 className="font-medium">Existing monthly allowances</h3>
                </div>
                {employee?.allowances.filter((allowance) => allowance.active).length ? (
                  <ul className="divide-y rounded-md border px-4">
                    {employee.allowances
                      .filter((allowance) => allowance.active)
                      .map((allowance) => (
                        <li
                          className="flex items-center justify-between gap-4 py-3 text-sm"
                          key={allowance.id}
                        >
                          <span>
                            {allowance.name}
                            <span className="ml-2 text-xs text-muted-foreground">
                              {allowance.taxable ? "Taxable" : "Non-taxable"}
                            </span>
                          </span>
                          <strong className="tabular-nums">
                            {new Intl.NumberFormat("en-NP", {
                              style: "currency",
                              currency: "NPR",
                            }).format(Number(allowance.amount))}
                          </strong>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
                    No active allowances.
                  </p>
                )}
              </section>
            </>
          )}

          <DialogFooter className="-mx-4 -mb-4 flex-row items-center justify-end gap-4 border-t pt-4 sm:-mx-6 sm:-mb-5">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving…"
                  : isEditing
                    ? "Save changes"
                    : "Create employee"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
