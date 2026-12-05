"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, Plus, Users, WalletCards } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspaceRole } from "@/components/layout/WorkspaceRoleProvider";

interface WorkspaceShellProps {
  children: ReactNode;
}

export default function WorkspaceShell({ children }: WorkspaceShellProps) {
  const { role, setRole } = useWorkspaceRole();
  const pathname = usePathname();
  const router = useRouter();
  const isPayrollRoute = pathname.startsWith("/payroll");
  const isReportRoute = pathname.startsWith("/payroll/reports/");
  const pageTitle = isReportRoute
    ? "Payroll report"
    : pathname === "/payroll/create"
      ? "Create payroll"
      : pathname === "/payroll/runs"
        ? "Payroll runs"
        : "Employee directory";

  const navigationItems = [
    {
      href: "/employees",
      label: "Employees",
      mobileLabel: "Employees",
      icon: Users,
      active: pathname === "/employees",
    },
    {
      href: "/payroll/create",
      label: "Create payroll",
      mobileLabel: "Create",
      icon: Plus,
      active: pathname === "/payroll/create",
    },
    {
      href: "/payroll/runs",
      label: "Payroll runs",
      mobileLabel: "Runs",
      icon: WalletCards,
      active: pathname === "/payroll/runs" || isReportRoute,
    },
  ];

  function changeRole(value: string | null) {
    if (value !== "admin" && value !== "employee") return;
    setRole(value);
    if (value === "employee" && isPayrollRoute) {
      router.push("/employees");
    }
  }

  function navLinkClass(active: boolean) {
    return `flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? "bg-slate-800 text-white"
        : "text-slate-300 hover:bg-slate-800 hover:text-white"
    }`;
  }

  function mobileNavLinkClass(active: boolean) {
    return `flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;
  }

  const visibleNavigationItems =
    role === "admin" ? navigationItems : navigationItems.slice(0, 1);

  return (
    <div className="min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 z-30 hidden w-64 flex-col border-r bg-slate-950 text-slate-100 lg:flex">
        <Link
          className="flex items-center gap-3 border-b border-slate-800 px-6 py-5"
          href="/employees"
          aria-label="Nepali Payroll home"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <span className="grid">
            <strong className="text-lg tracking-tight">Nepali Payroll</strong>
            <span className="text-xs tracking-[0.16em] text-slate-400">
              PAYROLL DESK
            </span>
          </span>
        </Link>

        <div className="px-4 pt-6">
          <p className="mb-3 px-3 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
            Workspace
          </p>
          <nav aria-label="Workspace navigation" className="space-y-1">
            <Link
              href={navigationItems[0].href}
              aria-current={navigationItems[0].active ? "page" : undefined}
              className={navLinkClass(navigationItems[0].active)}
            >
              <Users
                className={`size-4 ${navigationItems[0].active ? "text-emerald-300" : "text-slate-400"}`}
                aria-hidden="true"
              />
              Employees
            </Link>
            {role === "admin" && (
              <>
                <p className="mb-2 mt-6 px-3 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                  Payroll
                </p>
                {navigationItems.slice(1).map(({ href, label, icon: Icon, active }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={navLinkClass(active)}
                  >
                    <Icon
                      className={`size-4 ${active ? "text-emerald-300" : "text-slate-400"}`}
                      aria-hidden="true"
                    />
                    {label}
                  </Link>
                ))}
              </>
            )}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-800 p-4">
          <div className="flex items-center gap-3 px-2">
            <span className="grid size-9 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-emerald-200">
              {role === "admin" ? "HR" : "EM"}
            </span>
            <span className="grid min-w-0">
              <strong className="truncate text-sm">
                {role === "admin" ? "HR Administrator" : "Employee view"}
              </strong>
              <span className="text-xs text-slate-400">Demo role</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <Link
            href="/employees"
            className="flex items-center gap-2 lg:hidden"
            aria-label="Nepali Payroll home"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-800">
              <Building2 className="size-4" aria-hidden="true" />
            </span>
            <strong className="whitespace-nowrap text-sm font-semibold tracking-tight">
              Nepali Payroll
            </strong>
          </Link>
          <div className="hidden items-center gap-2 text-sm lg:flex">
            <span className="text-muted-foreground">Workspace</span>
            <span className="text-muted-foreground">/</span>
            <strong className="font-medium">{pageTitle}</strong>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="hidden sm:inline">View as</span>
              <Select value={role} onValueChange={changeRole}>
                <SelectTrigger aria-label="Choose demo role" className="w-32">
                  <SelectValue>
                    {role === "admin" ? "Admin / HR" : "Employee"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="admin">Admin / HR</SelectItem>
                  <SelectItem value="employee">Employee</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
        </header>
        <nav
          aria-label="Workspace navigation"
          className="flex gap-2 overflow-x-auto border-b bg-background px-4 py-2 lg:hidden"
        >
          {visibleNavigationItems.map(
            ({ href, mobileLabel, icon: Icon, active }) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`${mobileNavLinkClass(active)} flex-1 whitespace-nowrap`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {mobileLabel}
              </Link>
            ),
          )}
        </nav>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
