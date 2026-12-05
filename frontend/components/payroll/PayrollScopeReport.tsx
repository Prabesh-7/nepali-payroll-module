"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  FileText,
  Plus,
  Trash2,
  WalletCards,
} from "lucide-react";

import { listEmployees } from "@/app/services/employeeService";
import {
  createPayrollRun,
  getEmployeePayslip,
  getPayrollCostReport,
  getPayrollRun,
  listPayrollRuns,
} from "@/app/services/payrollService";
import PrintablePayslip from "@/components/payroll/PrintablePayslip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  OvertimeInput,
  PayrollCostReport,
  PayrollRun,
  PayrollRunReport,
  PayrollScope,
  EmployeePayslip,
} from "@/lib/types/payroll";
import type { Employee, UserRole } from "@/lib/types/employee";
import { createPayrollRunFormSchema } from "@/lib/schemas/payroll-run-form";

interface PayrollScopeReportProps {
  role: UserRole;
  view: "create" | "runs" | "report";
  runId?: number;
}

const scopeLabels: Record<PayrollScope, string> = {
  all: "All employees",
  ssf: "SSF registered",
  non_ssf: "Non-SSF",
};

const currency = new Intl.NumberFormat("en-NP", {
  style: "currency",
  currency: "NPR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(amount: string): string {
  return currency.format(Number(amount));
}

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to complete the payroll request.";
}

interface OvertimeDraft {
  employeeId: string;
  hours: string;
  hourlyRate: string;
  multiplier: string;
}

export default function PayrollScopeReport({
  role,
  view,
  runId,
}: PayrollScopeReportProps) {
  const router = useRouter();
  const [scope, setScope] = useState<PayrollScope>("all");
  const [period, setPeriod] = useState(currentPeriod);
  const [fiscalYear, setFiscalYear] = useState("2083/84");
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [overtimeRows, setOvertimeRows] = useState<OvertimeDraft[]>([]);
  const [report, setReport] = useState<PayrollRunReport | null>(null);
  const [costReport, setCostReport] = useState<PayrollCostReport | null>(null);
  const [payslip, setPayslip] = useState<EmployeePayslip | null>(null);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loadingPayslipId, setLoadingPayslipId] = useState<number | null>(null);
  const [loadingCostReport, setLoadingCostReport] = useState(false);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadRuns = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingRuns(true);
      setError("");
      try {
        const data = await listPayrollRuns(scope, role, signal);
        if (!signal?.aborted) setRuns(data);
      } catch (loadError) {
        if (!signal?.aborted) setError(messageFrom(loadError));
      } finally {
        if (!signal?.aborted) setLoadingRuns(false);
      }
    },
    [role, scope],
  );

  useEffect(() => {
    if (view !== "runs") return;
    const controller = new AbortController();
    void loadRuns(controller.signal);
    return () => controller.abort();
  }, [loadRuns, view]);

  useEffect(() => {
    if (view !== "create") return;
    const controller = new AbortController();
    setLoadingEmployees(true);
    void listEmployees({
      role,
      employmentType: scope,
      includeInactive: false,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setEmployees(data);
      })
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) setError(messageFrom(loadError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingEmployees(false);
      });
    return () => controller.abort();
  }, [role, scope, view]);

  useEffect(() => {
    if (view !== "report") return;
    setReport(null);
    setCostReport(null);
    setPayslip(null);
    if (!runId || !Number.isInteger(runId)) {
      setError("The payroll run could not be found.");
      setLoadingReport(false);
      return;
    }

    let active = true;
    setLoadingReport(true);
    setError("");
    void getPayrollRun(runId, role)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((loadError: unknown) => {
        if (active) setError(messageFrom(loadError));
      })
      .finally(() => {
        if (active) setLoadingReport(false);
      });

    return () => {
      active = false;
    };
  }, [role, runId, view]);

  function openReport(reportRunId: number) {
    router.push(`/payroll/reports/${reportRunId}`);
  }

  async function openPayslip(slipId: number) {
    setLoadingPayslipId(slipId);
    setError("");
    try {
      setPayslip(await getEmployeePayslip(slipId, role));
    } catch (loadError) {
      setError(messageFrom(loadError));
    } finally {
      setLoadingPayslipId(null);
    }
  }

  async function openCostReport(runId: number) {
    setLoadingCostReport(true);
    setError("");
    try {
      setCostReport(await getPayrollCostReport(runId, role));
    } catch (loadError) {
      setError(messageFrom(loadError));
    } finally {
      setLoadingCostReport(false);
    }
  }

  async function submitPayrollRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const eligibleEmployeeIds = new Set(
      employees
        .filter((employee) => employee.joining_date.slice(0, 7) <= period)
        .map((employee) => String(employee.id)),
    );
    const result = createPayrollRunFormSchema(eligibleEmployeeIds).safeParse({
      period,
      fiscalYear,
      scope,
      overtime: overtimeRows,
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
      setError("");

      const firstPath = Object.keys(errors)[0];
      const overtimePath = /^overtime\.(\d+)\.(employeeId|hours|hourlyRate|multiplier)$/.exec(
        firstPath ?? "",
      );
      const fieldIds: Record<string, string> = {
        period: "pay-period",
        fiscalYear: "fiscal-year",
      };
      const fieldId = overtimePath
        ? `overtime-${overtimePath[1]}-${overtimePath[2]}`
        : fieldIds[firstPath];
      if (fieldId) document.getElementById(fieldId)?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    setError("");
    try {
      const created = await createPayrollRun(
        {
          period: result.data.period,
          fiscal_year: result.data.fiscalYear,
          scope: result.data.scope,
          overtime: result.data.overtime.map((row): OvertimeInput => ({
            employee_id: Number(row.employeeId),
            hours: row.hours,
            hourly_rate: row.hourlyRate,
            multiplier: row.multiplier,
          })),
        },
        role,
      );
      router.push(`/payroll/reports/${created.run.id}`);
    } catch (runError) {
      setError(messageFrom(runError));
    } finally {
      setSubmitting(false);
    }
  }

  function changeScope(value: string | null) {
    if (value !== "all" && value !== "ssf" && value !== "non_ssf") return;
    setScope(value);
    setOvertimeRows([]);
    setFieldErrors({});
    if (view === "report") {
      setReport(null);
      setCostReport(null);
      setPayslip(null);
    }
  }

  function updateOvertimeRow(
    index: number,
    field: keyof OvertimeDraft,
    value: string,
  ) {
    setOvertimeRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
    clearFieldError(`overtime.${index}.${field}`);
  }

  function clearFieldError(path: string) {
    setFieldErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  }

  function clearOvertimeErrors() {
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([path]) => !path.startsWith("overtime."),
        ),
      ),
    );
  }

  const ssfCount =
    report?.slips.filter((slip) => slip.employee.employment_type === "ssf")
      .length ?? 0;
  const nonSsfCount = (report?.slips.length ?? 0) - ssfCount;
  const pageTitle =
    view === "create"
      ? "Create payroll"
      : view === "runs"
        ? "Payroll runs"
        : "Payroll report";

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          {pageTitle}
        </h1>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Payroll request failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {view === "create" && (
        <Card className="gap-0 border-border/80 shadow-sm">
          <CardHeader className="border-b px-5 py-4 sm:px-6">
            <CardTitle className="flex items-center gap-2 text-base">
              <WalletCards className="size-4 text-primary" aria-hidden="true" />
              Run configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 p-5 sm:p-6">
          <form
            className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
            noValidate
            onSubmit={submitPayrollRun}
          >
            <label className="grid gap-2 text-sm font-medium">
              Employment group
              <Select value={scope} onValueChange={changeScope}>
                <SelectTrigger
                  aria-label="Payroll employment group"
                  className="w-full"
                >
                  <SelectValue>{scopeLabels[scope]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{scopeLabels.all}</SelectItem>
                  <SelectItem value="ssf">{scopeLabels.ssf}</SelectItem>
                  <SelectItem value="non_ssf">{scopeLabels.non_ssf}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Pay period
              <Input
                id="pay-period"
                type="month"
                required
                value={period}
                aria-invalid={Boolean(fieldErrors.period)}
                aria-describedby={
                  fieldErrors.period ? "pay-period-error" : undefined
                }
                onChange={(event) => {
                  setPeriod(event.target.value);
                  clearFieldError("period");
                  clearOvertimeErrors();
                }}
              />
              <FieldError
                id="pay-period-error"
                message={fieldErrors.period}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Fiscal year
              <Input
                id="fiscal-year"
                required
                value={fiscalYear}
                onChange={(event) => {
                  setFiscalYear(event.target.value);
                  clearFieldError("fiscalYear");
                }}
                placeholder="2083/84"
                aria-invalid={Boolean(fieldErrors.fiscalYear)}
                aria-describedby={
                  fieldErrors.fiscalYear ? "fiscal-year-error" : undefined
                }
              />
              <FieldError
                id="fiscal-year-error"
                message={fieldErrors.fiscalYear}
              />
            </label>
            <div className="flex items-end">
              <Button
                type="submit"
                className="h-10 w-full xl:min-w-32"
                disabled={submitting}
              >
                {submitting ? "Calculating…" : "Run payroll"}
              </Button>
            </div>
          </form>
          <div className="space-y-4 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">Overtime entries</h3>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  loadingEmployees ||
                  employees.filter((employee) => employee.joining_date.slice(0, 7) <= period)
                    .length <= overtimeRows.length
                }
                onClick={() =>
                  setOvertimeRows((current) => [
                    ...current,
                    {
                      employeeId: "",
                      hours: "",
                      hourlyRate: "",
                      multiplier: "1.50",
                    },
                  ])
                }
              >
                <Plus aria-hidden="true" />
                Add overtime
              </Button>
            </div>
            {overtimeRows.length > 0 && (
              <div className="space-y-3">
                {overtimeRows.map((row, index) => {
                  const selectedByOtherRows = new Set(
                    overtimeRows
                      .filter((_, rowIndex) => rowIndex !== index)
                      .map((item) => item.employeeId),
                  );
                  const availableEmployees = employees.filter(
                    (employee) =>
                      employee.joining_date.slice(0, 7) <= period &&
                      (!selectedByOtherRows.has(String(employee.id)) ||
                        row.employeeId === String(employee.id)),
                  );

                  return (
                    <div
                      key={`overtime-${index}`}
                      className="grid gap-4 rounded-lg border border-border/70 bg-muted/20 p-4 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
                    >
                      <label className="grid gap-2 text-sm font-medium">
                        Employee
                        <Select
                          value={row.employeeId || undefined}
                          onValueChange={(value) =>
                            updateOvertimeRow(index, "employeeId", value ?? "")
                          }
                        >
                          <SelectTrigger
                            id={`overtime-${index}-employeeId`}
                            aria-label={`Overtime employee ${index + 1}`}
                            className="w-full"
                            aria-invalid={Boolean(
                              fieldErrors[`overtime.${index}.employeeId`],
                            )}
                            aria-describedby={
                              fieldErrors[`overtime.${index}.employeeId`]
                                ? `overtime-${index}-employeeId-error`
                                : undefined
                            }
                          >
                            <SelectValue placeholder="Select employee" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableEmployees.map((employee) => (
                              <SelectItem
                                key={employee.id}
                                value={String(employee.id)}
                              >
                                {employee.name} · {employee.employee_code}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FieldError
                          id={`overtime-${index}-employeeId-error`}
                          message={fieldErrors[`overtime.${index}.employeeId`]}
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Hours
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={row.hours}
                          id={`overtime-${index}-hours`}
                          aria-invalid={Boolean(
                            fieldErrors[`overtime.${index}.hours`],
                          )}
                          aria-describedby={
                            fieldErrors[`overtime.${index}.hours`]
                              ? `overtime-${index}-hours-error`
                              : undefined
                          }
                          onChange={(event) =>
                            updateOvertimeRow(index, "hours", event.target.value)
                          }
                        />
                        <FieldError
                          id={`overtime-${index}-hours-error`}
                          message={fieldErrors[`overtime.${index}.hours`]}
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Hourly rate (NPR)
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={row.hourlyRate}
                          id={`overtime-${index}-hourlyRate`}
                          aria-invalid={Boolean(
                            fieldErrors[`overtime.${index}.hourlyRate`],
                          )}
                          aria-describedby={
                            fieldErrors[`overtime.${index}.hourlyRate`]
                              ? `overtime-${index}-hourlyRate-error`
                              : undefined
                          }
                          onChange={(event) =>
                            updateOvertimeRow(index, "hourlyRate", event.target.value)
                          }
                        />
                        <FieldError
                          id={`overtime-${index}-hourlyRate-error`}
                          message={fieldErrors[`overtime.${index}.hourlyRate`]}
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-medium">
                        Multiplier
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          value={row.multiplier}
                          id={`overtime-${index}-multiplier`}
                          aria-invalid={Boolean(
                            fieldErrors[`overtime.${index}.multiplier`],
                          )}
                          aria-describedby={
                            fieldErrors[`overtime.${index}.multiplier`]
                              ? `overtime-${index}-multiplier-error`
                              : undefined
                          }
                          onChange={(event) =>
                            updateOvertimeRow(index, "multiplier", event.target.value)
                          }
                        />
                        <FieldError
                          id={`overtime-${index}-multiplier-error`}
                          message={fieldErrors[`overtime.${index}.multiplier`]}
                        />
                      </label>
                      <div className="flex items-end justify-end xl:justify-start">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove overtime entry ${index + 1}`}
                          onClick={() => {
                            clearOvertimeErrors();
                            setOvertimeRows((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index),
                            );
                          }}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </CardContent>
        </Card>
      )}

      {view === "runs" && (
        <Card className="gap-0 overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="flex flex-col items-start justify-between gap-4 border-b p-5 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">Run history</CardTitle>
            </div>
            <CardDescription>
              {loadingRuns
                ? "Loading payroll history…"
                : `${runs.length} run${runs.length === 1 ? "" : "s"} found`}
            </CardDescription>
          </div>
          <Select value={scope} onValueChange={changeScope}>
            <SelectTrigger
              aria-label="Filter payroll runs by employment group"
              className="w-full sm:w-48"
            >
              <SelectValue>{scopeLabels[scope]}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">{scopeLabels.all}</SelectItem>
              <SelectItem value="ssf">{scopeLabels.ssf}</SelectItem>
              <SelectItem value="non_ssf">{scopeLabels.non_ssf}</SelectItem>
            </SelectContent>
          </Select>
          </CardHeader>
        <div className="hidden xl:block">
          <Table className="min-w-[720px] [&_th]:px-4 [&_td]:px-4 [&_td]:py-3">
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Fiscal year</TableHead>
                <TableHead>Employment group</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Report</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow key={run.id}>
                  <TableCell className="font-medium">{run.period}</TableCell>
                  <TableCell>{run.fiscal_year}</TableCell>
                  <TableCell>{scopeLabels[run.scope]}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{run.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void openReport(run.id)}
                    >
                      View report
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {loadingRuns && runs.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading payroll history…
                  </TableCell>
                </TableRow>
              )}
              {!loadingRuns && runs.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No payroll runs found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="divide-y xl:hidden">
          {runs.map((run) => (
            <article key={run.id} className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-950">{run.period}</h3>
                <Badge variant="outline">{run.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                FY {run.fiscal_year} <span aria-hidden="true">·</span>{" "}
                {scopeLabels[run.scope]}
              </p>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                size="sm"
                onClick={() => void openReport(run.id)}
              >
                View report
              </Button>
            </article>
          ))}
          {loadingRuns && runs.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Loading payroll history…
            </p>
          )}
          {!loadingRuns && runs.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No payroll runs found.
            </p>
          )}
        </div>
        </Card>
      )}

      {view === "report" && loadingReport && (
        <Card className="border-border/80 shadow-sm">
          <CardContent className="flex min-h-40 items-center justify-center gap-3 text-sm text-muted-foreground">
            <span className="size-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            Loading payroll report…
          </CardContent>
        </Card>
      )}
      {view === "report" && report && (
        <Card className="gap-0 overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="space-y-3 border-b p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Payroll report · {report.run.period}
                </CardTitle>
                <CardDescription className="mt-1">
                  {report.run.fiscal_year} · {scopeLabels[report.run.scope]}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">SSF · {ssfCount}</Badge>
                <Badge variant="outline">Non-SSF · {nonSsfCount}</Badge>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void openCostReport(report.run.id)}
                  disabled={loadingCostReport}
                >
                  {loadingCostReport ? "Loading…" : "Internal cost view"}
                </Button>
              </div>
            </div>
          </CardHeader>
          <div className="hidden xl:block">
            <Table className="min-w-[980px] [&_th]:px-4 [&_td]:px-4 [&_td]:py-3">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Employment type</TableHead>
                  <TableHead className="text-right">Employee SSF</TableHead>
                  <TableHead className="text-right">Income tax (TDS)</TableHead>
                  <TableHead className="text-right">Net pay</TableHead>
                  <TableHead className="text-right">Payslip</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.slips.map((slip) => {
                  const hasSsfLine = slip.deductions.some(
                    (line) => line.name === "Employee SSF contribution",
                  );
                  return (
                    <TableRow key={slip.id}>
                      <TableCell>
                        <div className="font-medium">{slip.employee.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {slip.employee.employee_code}
                        </div>
                      </TableCell>
                      <TableCell>
                        {scopeLabels[slip.employee.employment_type]}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {hasSsfLine ? formatAmount(slip.employee_ssf) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAmount(slip.income_tax)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatAmount(slip.net_pay)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void openPayslip(slip.id)}
                          disabled={loadingPayslipId !== null}
                        >
                          <FileText aria-hidden="true" />
                          {loadingPayslipId === slip.id
                            ? "Loading…"
                            : "View payslip"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {report.slips.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground"
                    >
                      This payroll run has no employee slips.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="divide-y xl:hidden">
            {report.slips.map((slip) => {
              const hasSsfLine = slip.deductions.some(
                (line) => line.name === "Employee SSF contribution",
              );
              return (
                <article key={slip.id} className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-950">
                        {slip.employee.name}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {slip.employee.employee_code}
                      </p>
                    </div>
                    <Badge variant="outline">
                      {scopeLabels[slip.employee.employment_type]}
                    </Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-muted/40 p-3">
                      <dt className="text-xs text-muted-foreground">
                        Employee SSF
                      </dt>
                      <dd className="mt-1 font-medium tabular-nums">
                        {hasSsfLine ? formatAmount(slip.employee_ssf) : "—"}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <dt className="text-xs text-muted-foreground">
                        Income tax (TDS)
                      </dt>
                      <dd className="mt-1 font-medium tabular-nums">
                        {formatAmount(slip.income_tax)}
                      </dd>
                    </div>
                    <div className="col-span-2 rounded-lg bg-emerald-50 p-3">
                      <dt className="text-xs text-emerald-800">Net pay</dt>
                      <dd className="mt-1 font-semibold tabular-nums text-emerald-950">
                        {formatAmount(slip.net_pay)}
                      </dd>
                    </div>
                  </dl>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    size="sm"
                    onClick={() => void openPayslip(slip.id)}
                    disabled={loadingPayslipId !== null}
                  >
                    <FileText aria-hidden="true" />
                    {loadingPayslipId === slip.id
                      ? "Loading…"
                      : "View payslip"}
                  </Button>
                </article>
              );
            })}
            {report.slips.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-foreground">
                This payroll run has no employee slips.
              </p>
            )}
          </div>
        </Card>
      )}
      {view === "report" && costReport && (
        <Card className="gap-0 overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="border-b p-5 sm:p-6">
            <CardTitle className="text-base">
              Internal employer cost · {costReport.period}
            </CardTitle>
            <CardDescription>
              Employer SSF and admin-only secret salary.
            </CardDescription>
          </CardHeader>
          <div className="hidden xl:block">
            <Table className="min-w-[760px] [&_th]:px-4 [&_td]:px-4 [&_td]:py-3">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="text-right">Secret salary</TableHead>
                  <TableHead className="text-right">Employer SSF</TableHead>
                  <TableHead className="text-right">
                    Total employer cost
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {costReport.employees.map((employee) => (
                  <TableRow key={employee.employee_id}>
                    <TableCell>
                      <div className="font-medium">{employee.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {employee.employee_code}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatAmount(employee.secret_salary)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatAmount(employee.employer_ssf)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatAmount(employee.total_employer_cost)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={3} className="font-semibold">
                    Total employer cost
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatAmount(costReport.total_employer_cost)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="divide-y xl:hidden">
            {costReport.employees.map((employee) => (
              <article
                key={employee.employee_id}
                className="space-y-4 p-4 sm:p-5"
              >
                <div>
                  <h3 className="font-semibold text-slate-950">
                    {employee.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {employee.employee_code}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-muted/40 p-3">
                    <dt className="text-xs text-muted-foreground">
                      Secret salary
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums">
                      {formatAmount(employee.secret_salary)}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-3">
                    <dt className="text-xs text-muted-foreground">
                      Employer SSF
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums">
                      {formatAmount(employee.employer_ssf)}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-lg bg-emerald-50 p-3">
                    <dt className="text-xs text-emerald-800">
                      Total employer cost
                    </dt>
                    <dd className="mt-1 font-semibold tabular-nums text-emerald-950">
                      {formatAmount(employee.total_employer_cost)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
            {costReport.employees.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No employee costs are available for this run.
              </p>
            )}
            <div className="flex items-center justify-between gap-3 bg-muted/30 p-4 font-semibold sm:px-5">
              <span>Total employer cost</span>
              <span className="text-right tabular-nums">
                {formatAmount(costReport.total_employer_cost)}
              </span>
            </div>
          </div>
        </Card>
      )}
      {view === "report" && payslip && (
        <PrintablePayslip
          payslip={payslip}
          onClose={() => setPayslip(null)}
        />
      )}
    </section>
  );
}
