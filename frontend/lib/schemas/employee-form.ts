import { z } from "zod";

import { decimalString } from "@/lib/schemas/common";

function requiredText(label: string, maxLength: number) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(maxLength, `${label} must be ${maxLength} characters or fewer.`);
}

const secretSalary = z
  .string()
  .trim()
  .transform((value) => value || "0.00")
  .pipe(decimalString("Secret salary", 0));

const joiningDate = z
  .string()
  .trim()
  .min(1, "Joining date is required.")
  .refine((value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match || Number(match[1]) === 0) return false;

    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(date.valueOf()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid joining date.");

const allowanceSchema = z.object({
  name: requiredText("Allowance name", 120),
  amount: decimalString("Allowance amount", 0),
  taxable: z.boolean(),
});

export const employeeFormSchema = z.object({
  employee_code: requiredText("Employee ID", 32),
  name: requiredText("Full name", 160),
  department: requiredText("Department", 120),
  designation: requiredText("Designation", 120),
  employment_type: z.enum(["ssf", "non_ssf"]),
  basic_pay: decimalString("Basic pay", 0.01),
  joining_date: joiningDate,
  bank_name: requiredText("Bank name", 120),
  bank_account_name: requiredText("Account holder", 160),
  bank_account_number: requiredText("Account number", 64),
  secret_salary: secretSalary,
  allowances: z.array(allowanceSchema).optional(),
});
