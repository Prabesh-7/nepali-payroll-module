"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlertCircle, FileText, RefreshCw, WalletCards } from "lucide-react";

import {
  createPayrollRun,
  getEmployeePayslip,
  getPayrollRun,
  listPayrollRuns,
} from "@/app/services/payrollService";
import PrintablePayslip from "@/components/payroll/PrintablePayslip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  PayrollRun,
  PayrollRunReport,
  PayrollScope,
  EmployeePayslip,
} from "@/lib/types/payroll";
import type { UserRole } from "@/lib/types/employee";

interface PayrollScopeReportProps {
  role: UserRole;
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

export default function PayrollScopeReport({
  role,
}: PayrollScopeReportProps) {
  const [scope, setScope] = useState<PayrollScope>("all");
  const [period, setPeriod] = useState(currentPeriod);
  const [fiscalYear, setFiscalYear] = useState("2083/84");
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [report, setReport] = useState<PayrollRunReport | null>(null);
  const [payslip, setPayslip] = useState<EmployeePayslip | null>(null);
  const [loadingPayslipId, setLoadingPayslipId] = useState<number | null>(null);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
    const controller = new AbortController();
    void loadRuns(controller.signal);
    return () => controller.abort();
  }, [loadRuns]);

  async function openReport(runId: number) {
    setLoadingReport(true);
    setError("");
    setPayslip(null);
    try {
      setReport(await getPayrollRun(runId, role));
    } catch (loadError) {
      setError(messageFrom(loadError));
    } finally {
      setLoadingReport(false);
    }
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

  async function submitPayrollRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const created = await createPayrollRun(
        {
          period,
          fiscal_year: fiscalYear.trim(),
          scope,
          overtime: [],
        },
        role,
      );
      setReport(created);
      setPayslip(null);
      await loadRuns();
    } catch (runError) {
      setError(messageFrom(runError));
    } finally {
      setSubmitting(false);
    }
  }

  function changeScope(value: string | null) {
    if (value !== "all" && value !== "ssf" && value !== "non_ssf") return;
    setScope(value);
    setReport(null);
    setPayslip(null);
  }

  const ssfCount =
    report?.slips.filter((slip) => slip.employee.employment_type === "ssf")
      .length ?? 0;
  const nonSsfCount = (report?.slips.length ?? 0) - ssfCount;

  return (
    <section id="payroll" className="space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
          Payroll operations
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
          SSF and Non-SSF payroll
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Run and review payroll by employment type. Non-SSF slips exclude SSF
          deductions and SSF tax relief.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Payroll request failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="border-border/80 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <WalletCards className="size-4 text-primary" aria-hidden="true" />
            Create a payroll run
          </CardTitle>
          <CardDescription>
            Choose an employment group to calculate and report separately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
            onSubmit={submitPayrollRun}
          >
            <label className="grid gap-2 text-sm font-medium">
              Employment group
              <Select value={scope} onValueChange={changeScope}>
                <SelectTrigger aria-label="Payroll employment group">
                  <SelectValue />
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
                type="month"
                required
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Fiscal year
              <Input
                required
                minLength={4}
                maxLength={16}
                value={fiscalYear}
                onChange={(event) => setFiscalYear(event.target.value)}
              />
            </label>
            <div className="flex items-end">
              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !period || !fiscalYear.trim()}
              >
                {submitting ? "Calculating…" : "Run payroll"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/80 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b">
          <div className="space-y-1">
            <CardTitle className="text-base">
              {scopeLabels[scope]} payroll runs
            </CardTitle>
            <CardDescription>
              {loadingRuns
                ? "Loading payroll history…"
                : `${runs.length} run${runs.length === 1 ? "" : "s"} found`}
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadRuns()}
            disabled={loadingRuns}
          >
            <RefreshCw
              className={loadingRuns ? "animate-spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </CardHeader>
        <Table>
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
                    disabled={loadingReport}
                  >
                    View report
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loadingRuns && runs.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-muted-foreground"
                >
                  No {scopeLabels[scope].toLowerCase()} payroll runs found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {loadingReport && (
        <p className="text-sm text-muted-foreground">Loading payroll report…</p>
      )}
      {report && (
        <Card className="overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Payroll report · {report.run.period}
                </CardTitle>
                <CardDescription className="mt-1">
                  {report.run.fiscal_year} · {scopeLabels[report.run.scope]}
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline">SSF · {ssfCount}</Badge>
                <Badge variant="outline">Non-SSF · {nonSsfCount}</Badge>
              </div>
            </div>
          </CardHeader>
          <Table>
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
                    <TableCell className="text-right">
                      {hasSsfLine ? formatAmount(slip.employee_ssf) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatAmount(slip.income_tax)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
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
          <CardContent className="border-t bg-muted/20 py-3 text-xs text-muted-foreground">
            SSF is shown only when an employee SSF deduction line exists.
            Non-SSF employees receive no SSF deduction and no SSF-linked tax
            exemption.
          </CardContent>
        </Card>
      )}
      {payslip && (
        <PrintablePayslip
          payslip={payslip}
          onClose={() => setPayslip(null)}
        />
      )}
    </section>
  );
}
