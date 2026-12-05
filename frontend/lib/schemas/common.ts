import { z } from "zod";

const amountPattern = /^\d+(?:\.\d{1,2})?$/;

export function decimalString(label: string, minimum: number) {
  const minimumDescription =
    minimum === 0 ? "zero or greater" : `at least ${minimum.toFixed(2)}`;

  return z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine(
      (value) =>
        amountPattern.test(value) &&
        Number.isFinite(Number(value)) &&
        Number(value) >= minimum,
      `${label} must be ${minimumDescription}, with up to 2 decimal places.`,
    );
}
