import { Banknote, Users, UsersRound, WalletCards } from "lucide-react";

import {
  Card,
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
      className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Employee summary"
    >
      {metrics.map(({ label, value, icon: Icon }) => (
        <Card
          key={label}
          className="min-h-28 gap-4 border-border/80 p-5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="min-w-0 text-sm font-medium leading-5 text-muted-foreground">
              {label}
            </CardTitle>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-800">
              <Icon className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="text-2xl font-semibold leading-none tracking-tight tabular-nums text-slate-950">
            {value}
          </div>
        </Card>
      ))}
    </section>
  );
}
