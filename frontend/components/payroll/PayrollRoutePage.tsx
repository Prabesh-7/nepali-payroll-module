"use client";

import WorkspaceShell from "@/components/layout/WorkspaceShell";
import { useWorkspaceRole } from "@/components/layout/WorkspaceRoleProvider";
import PayrollScopeReport from "@/components/payroll/PayrollScopeReport";

interface PayrollRoutePageProps {
  view: "create" | "runs" | "report";
  runId?: number;
}

export default function PayrollRoutePage({
  view,
  runId,
}: PayrollRoutePageProps) {
  const { role } = useWorkspaceRole();

  return (
    <WorkspaceShell>
      {role === "admin" ? (
        <PayrollScopeReport role={role} view={view} runId={runId} />
      ) : (
        <div
          className="rounded-xl border bg-card p-6 text-sm text-muted-foreground shadow-sm"
          role="status"
        >
          Payroll tools are available in the Admin / HR view.
        </div>
      )}
    </WorkspaceShell>
  );
}
