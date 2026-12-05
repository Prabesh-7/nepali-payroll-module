"use client";

import { useParams } from "next/navigation";

import PayrollRoutePage from "@/components/payroll/PayrollRoutePage";

export default function PayrollReportPage() {
  const params = useParams<{ runId: string }>();
  const runId = Number(params.runId);

  return <PayrollRoutePage view="report" runId={runId} />;
}
