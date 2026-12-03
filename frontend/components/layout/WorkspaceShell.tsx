"use client";

import type { ReactNode } from "react";
import {
  Building2,
  CircleCheck,
  CircleHelp,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UserRole } from "@/lib/types/employee";

type WorkspaceSection = "employees" | "payroll";

interface WorkspaceShellProps {
  children: ReactNode;
  role: UserRole;
  apiStatus: "checking" | "connected" | "offline";
  section: WorkspaceSection;
  onRoleChange: (role: UserRole) => void;
  onSectionChange: (section: WorkspaceSection) => void;
}

const apiStatusLabel = {
  checking: "Checking API",
  connected: "API connected",
  offline: "API unavailable",
} as const;

export default function WorkspaceShell({
  children,
  role,
  apiStatus,
  section,
  onRoleChange,
  onSectionChange,
}: WorkspaceShellProps) {
  const navigationItems: {
    section: WorkspaceSection;
    label: string;
    icon: LucideIcon;
  }[] = [
    { section: "employees", label: "Employees", icon: Users },
    ...(role === "admin"
      ? [{ section: "payroll" as const, label: "Payroll runs", icon: WalletCards }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 z-30 hidden w-64 flex-col border-r bg-slate-950 text-slate-100 lg:flex">
        <a
          className="flex items-center gap-3 border-b border-slate-800 px-6 py-6"
          href="/"
          aria-label="Naya Payroll home"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <span className="grid">
            <strong className="text-lg tracking-tight">Naya Payroll</strong>
            <span className="text-xs tracking-[0.16em] text-slate-400">
              PAYROLL DESK
            </span>
          </span>
        </a>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
            Workspace
          </p>
          <nav aria-label="Workspace navigation" className="space-y-1">
            {navigationItems.map(({ section: itemSection, label, icon: Icon }) => {
              const isActive = section === itemSection;
              return (
                <button
                  key={itemSection}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSectionChange(itemSection)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-800 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`size-4 ${isActive ? "text-emerald-300" : "text-slate-400"}`}
                    aria-hidden="true"
                  />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto space-y-5 p-4">
          <div className="flex gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Local workspace</p>
              <p className="text-xs text-slate-400">Data stays on this machine</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-2">
            <span className="grid size-9 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-emerald-200">
              {role === "admin" ? "HR" : "EM"}
            </span>
            <span className="grid min-w-0">
              <strong className="truncate text-sm">
                {role === "admin" ? "HR Administrator" : "Employee view"}
              </strong>
              <span className="text-xs text-slate-400">Demo role · no sign-in</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="hidden items-center gap-2 text-sm sm:flex">
            <span className="text-muted-foreground">Workspace</span>
            <span className="text-muted-foreground">/</span>
            <strong className="font-medium">
              {section === "employees" ? "Employee directory" : "Payroll runs"}
            </strong>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Badge
              variant="outline"
              className={
                apiStatus === "connected"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : apiStatus === "offline"
                    ? "border-destructive/20 bg-destructive/5 text-destructive"
                    : "border-amber-200 bg-amber-50 text-amber-700"
              }
            >
              <span className="mr-1.5 size-1.5 rounded-full bg-current" />
              {apiStatusLabel[apiStatus]}
            </Badge>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="hidden sm:inline">View as</span>
              <Select
                value={role}
                onValueChange={(value) => onRoleChange(value as UserRole)}
              >
                <SelectTrigger aria-label="Choose demo role" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="admin">Admin / HR</SelectItem>
                  <SelectItem value="employee">Employee</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <span
              className="grid size-9 place-items-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-800"
              aria-hidden="true"
            >
              {role === "admin" ? "H" : "E"}
            </span>
          </div>
        </header>
        <nav
          aria-label="Workspace navigation"
          className="flex gap-2 border-b bg-background px-4 py-2 lg:hidden"
        >
          {navigationItems.map(({ section: itemSection, label, icon: Icon }) => {
            const isActive = section === itemSection;
            return (
              <button
                key={itemSection}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onSectionChange(itemSection)}
                className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>
        <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-8">
          {children}
          <div className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground lg:hidden">
            <CircleHelp className="size-3.5" aria-hidden="true" />
            Naya Payroll · Local workspace
          </div>
        </main>
      </div>
    </div>
  );
}
