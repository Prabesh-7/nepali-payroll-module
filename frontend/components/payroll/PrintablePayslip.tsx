"use client";

import { Printer, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { EmployeePayslip } from "@/lib/types/payroll";

interface PrintablePayslipProps {
  payslip: EmployeePayslip;
  onClose: () => void;
}

const currency = new Intl.NumberFormat("en-NP", {
  style: "currency",
  currency: "NPR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(amount: string): string {
  return currency.format(Number(amount));
}

export default function PrintablePayslip({
  payslip,
  onClose,
}: PrintablePayslipProps) {
  const ssfLine = payslip.deductions.find(
    (line) => line.name === "Employee SSF contribution",
  );
  const totalDeductions = payslip.deductions.reduce(
    (total, line) => total + Number(line.amount),
    0,
  );

  return (
    <section id="payslip-print-area" className="mx-auto max-w-4xl">
      <Card className="border-border shadow-sm print:rounded-none print:border-0 print:shadow-none">
        <CardHeader className="border-b bg-slate-50 px-6 py-6 print:bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Naya Payroll
              </p>
              <CardTitle className="mt-2 text-2xl">Payslip</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Pay period {payslip.period} · Fiscal year {payslip.fiscal_year}
              </p>
            </div>
            <div className="flex gap-2 payslip-no-print">
              <Button type="button" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                Print / Save PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                aria-label="Close payslip"
              >
                <X aria-hidden="true" />
                Close
              </Button>
            </div>
          </div>
          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Employee</dt>
              <dd className="mt-1 font-medium">{payslip.employee.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Employee ID</dt>
              <dd className="mt-1 font-medium">
                {payslip.employee.employee_code}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Department</dt>
              <dd className="mt-1 font-medium">
                {payslip.employee.department}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Designation</dt>
              <dd className="mt-1 font-medium">
                {payslip.employee.designation}
              </dd>
            </div>
          </dl>
        </CardHeader>

        <CardContent className="space-y-7 px-6 py-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Gross earnings</p>
              <p className="mt-1 font-semibold">
                {formatAmount(payslip.gross_earnings)}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Employee SSF</p>
              <p className="mt-1 font-semibold">
                {ssfLine ? formatAmount(ssfLine.amount) : "Not applicable"}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Income tax (TDS)</p>
              <p className="mt-1 font-semibold">
                {formatAmount(payslip.income_tax)}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs text-emerald-800">Net pay</p>
              <p className="mt-1 font-semibold text-emerald-950">
                {formatAmount(payslip.net_pay)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Earnings</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount (NPR)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslip.earnings.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{line.name}</TableCell>
                    <TableCell className="text-right">
                      {formatAmount(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Gross earnings</TableCell>
                  <TableCell className="text-right">
                    {formatAmount(payslip.gross_earnings)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Deductions</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount (NPR)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslip.deductions.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{line.name}</TableCell>
                    <TableCell className="text-right">
                      {formatAmount(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total deductions</TableCell>
                  <TableCell className="text-right">
                    {formatAmount(totalDeductions.toFixed(2))}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>

          <div className="flex items-center justify-between border-t-2 border-slate-900 pt-4 text-base font-semibold">
            <span>Net pay</span>
            <span>{formatAmount(payslip.net_pay)}</span>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            This payslip is generated from the payroll records for the stated
            pay period.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
