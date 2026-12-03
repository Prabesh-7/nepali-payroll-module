# Naya Payroll frontend

The Next.js frontend provides employee management, payroll run filtering, and
printable employee-safe payslips.

Run the complete application from the repository root with:

```bash
python3 scripts/dev.py
```

See the root [README](../README.md) for setup, API, and calculation details.

## Structure

- `app/page.tsx` — employee workspace and payroll view composition.
- `app/services/` — typed API requests for employees and payroll.
- `components/employees/` — employee summary, filters, table, and dialogs.
- `components/payroll/` — payroll reports and printable payslip.
- `components/layout/` — shared application shell.
- `components/ui/` — shadcn/ui primitives.
- `lib/config.ts` and `lib/endPoints.ts` — environment-backed API URL and endpoint definitions.
- `lib/types/` — frontend API models.

The demo role selector illustrates employee-safe API responses only; it does not
provide authentication.
