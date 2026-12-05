import { z } from "zod";

import { decimalString } from "@/lib/schemas/common";

const overtimeSchema = z.object({
  employeeId: z.string().trim().min(1, "Select an employee."),
  hours: decimalString("Hours", 0),
  hourlyRate: decimalString("Hourly rate", 0),
  multiplier: decimalString("Multiplier", 0.01),
});

export function createPayrollRunFormSchema(
  eligibleEmployeeIds: ReadonlySet<string>,
) {
  return z
    .object({
      scope: z.enum(["all", "ssf", "non_ssf"]),
      period: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Select a valid pay period."),
      fiscalYear: z
        .string()
        .trim()
        .regex(/^\d{4}\/\d{2}$/, "Use the fiscal year format YYYY/YY."),
      overtime: z.array(overtimeSchema),
    })
    .superRefine((form, context) => {
      const selectedEmployees = new Set<string>();

      form.overtime.forEach((row, index) => {
        if (
          row.employeeId &&
          !eligibleEmployeeIds.has(row.employeeId)
        ) {
          context.addIssue({
            code: "custom",
            path: ["overtime", index, "employeeId"],
            message: "Choose an employee who joined by this pay period.",
          });
        }

        if (row.employeeId && selectedEmployees.has(row.employeeId)) {
          context.addIssue({
            code: "custom",
            path: ["overtime", index, "employeeId"],
            message: "Each employee can have only one overtime entry.",
          });
        }

        selectedEmployees.add(row.employeeId);
      });
    });
}
