import { Pencil, UserRoundX } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Employee, UserRole } from "@/lib/types/employee";

interface EmployeeTableProps {
  employees: Employee[];
  role: UserRole;
  onEdit: (employee: Employee) => void;
  onDeactivate: (employee: Employee) => void;
  onReactivate: (employee: Employee) => void;
}

function formatNpr(value: string): string {
  return new Intl.NumberFormat("en-NP", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function maskedAccount(accountNumber: string): string {
  if (!accountNumber) return "Not provided";
  return `•••• ${accountNumber.slice(-4)}`;
}

export default function EmployeeTable({
  employees,
  role,
  onEdit,
  onDeactivate,
  onReactivate,
}: EmployeeTableProps) {
  if (!employees.length) {
    return (
      <div className="flex flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
        <h3 className="font-medium">No employees found</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Adjust your search or filters.
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/30 hover:bg-muted/30">
          <TableHead className="min-w-56 whitespace-nowrap pl-6">Employee</TableHead>
          <TableHead className="whitespace-nowrap">Department</TableHead>
          <TableHead className="whitespace-nowrap">Employment</TableHead>
          <TableHead className="whitespace-nowrap text-right">Monthly basic</TableHead>
          <TableHead className="whitespace-nowrap">Joined</TableHead>
          <TableHead className="whitespace-nowrap">Bank account</TableHead>
          <TableHead className="whitespace-nowrap">Status</TableHead>
          {role === "admin" && (
            <TableHead className="whitespace-nowrap pr-6 text-right">Actions</TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {employees.map((employee) => (
          <TableRow
            className={!employee.is_active ? "bg-muted/30 text-muted-foreground" : ""}
            key={employee.id}
          >
            <TableCell className="pl-6">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-800">
                  {initials(employee.name)}
                </span>
                <span className="grid min-w-0">
                  <strong className="truncate font-medium text-foreground">
                    {employee.name}
                  </strong>
                  <span className="truncate text-xs text-muted-foreground">
                    {employee.employee_code} · {employee.designation}
                  </span>
                </span>
              </div>
            </TableCell>
            <TableCell className="max-w-44 truncate">{employee.department}</TableCell>
            <TableCell className="whitespace-nowrap">
              <Badge
                variant="outline"
                className={
                  employee.employment_type === "ssf"
                    ? "border-blue-200 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }
              >
                {employee.employment_type === "ssf" ? "SSF registered" : "Non-SSF"}
              </Badge>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums text-foreground">
              {formatNpr(employee.basic_pay)}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {new Intl.DateTimeFormat("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              }).format(new Date(`${employee.joining_date}T00:00:00Z`))}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <span className="grid">
                <strong className="font-medium text-foreground">{employee.bank_name}</strong>
                <span className="text-xs text-muted-foreground">
                  {maskedAccount(employee.bank_account_number)}
                </span>
              </span>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <Badge
                variant="outline"
                className={
                  employee.is_active
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }
              >
                {employee.is_active ? "Active" : "Inactive"}
              </Badge>
            </TableCell>
            {role === "admin" && (
              <TableCell className="pr-6 text-right">
                {employee.is_active ? (
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(employee)}
                      aria-label={`Edit ${employee.name}`}
                    >
                      <Pencil aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => onDeactivate(employee)}
                      aria-label={`Deactivate ${employee.name}`}
                    >
                      <UserRoundX aria-hidden="true" />
                      Deactivate
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onReactivate(employee)}
                    aria-label={`Reactivate ${employee.name}`}
                  >
                    Reactivate
                  </Button>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
