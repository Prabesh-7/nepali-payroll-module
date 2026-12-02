import { Banknote, Users, UsersRound, WalletCards } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Employee } from "@/lib/types/employee";

interface EmployeeSummaryProps {
  employees: Employee[];
}

function formatNpr(amount: number): string {
  return new Intl.NumberFormat("en-NP", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function EmployeeSummary({ employees }: EmployeeSummaryProps) {
  const active = employees.filter((employee) => employee.is_active);
  const ssfCount = active.filter(
    (employee) => employee.employment_type === "ssf",
  ).length;
  const nonSsfCount = active.length - ssfCount;
  const monthlyBasic = active.reduce(
    (total, employee) => total + Number(employee.basic_pay),
    0,
  );

  const metrics = [
    { label: "Active employees", value: String(active.length), icon: Users },
    { label: "SSF registered", value: String(ssfCount), icon: UsersRound },
    { label: "Non-SSF", value: String(nonSsfCount), icon: WalletCards },
    {
      label: "Monthly basic payroll",
      value: formatNpr(monthlyBasic),
      icon: Banknote,
    },
  ];

  return (
    <section
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Employee summary"
    >
      {metrics.map(({ label, value, icon: Icon }) => (
        <Card key={label} className="border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {label}
            </CardTitle>
            <Icon className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">{value}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {label === "Monthly basic payroll"
                ? "For active employees"
                : "Current roster"}
            </p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
