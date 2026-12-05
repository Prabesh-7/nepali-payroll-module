# Nepali Payroll

A small, local payroll application for managing employees, calculating monthly
payroll, and generating printable payslips. The backend uses SQLite by default;
no cloud services or paid APIs are required.

## Run locally

Requirements: Python 3.11+, Node.js 18.17+, and npm.

From the repository root, run:

```bash
python3 scripts/dev.py
```

On first run, the launcher creates a Python virtual environment, installs the
backend and frontend dependencies, and creates `frontend/.env.local` from the
example configuration. It then starts both local services. Press Ctrl+C to stop.
Development and production builds use separate ignored output directories, so
building while the development server is running will not replace its chunks.

- Application: <http://localhost:3000>
- API and interactive docs: <http://localhost:8000/docs>

The database is created at `backend/data/payroll.db`. Set `DATABASE_URL` to use
another SQLAlchemy database URL. `API_PORT` and `FRONTEND_PORT` can be set to
change the default local ports. For example, on macOS/Linux:

```bash
API_PORT=8001 FRONTEND_PORT=3001 python3 scripts/dev.py
```

## Try the payroll workflow

1. In **Employees**, add one SSF-registered employee and one Non-SSF employee.
   Enter dummy employee and bank details; add any named monthly allowances as
   needed.
2. In **Create payroll**, choose a pay period, fiscal year (`2083/84` is seeded),
   and employment group. Add optional overtime, then run payroll.
3. In the report, inspect each employee's payslip. Use **Print / Save PDF** to
   generate a printable sample from the system. The **Internal cost view** is
   admin-only.

Payroll runs and slips are saved locally. A run cannot be repeated for the same
period and scope, and an employee cannot receive multiple slips for one period.

## Calculation rules

All monetary calculations use Python `Decimal`, rounded to two decimal places
using `ROUND_HALF_UP`.

| Annual taxable income | Marginal rate |
| --- | ---: |
| First NPR 1,000,000 | 1% |
| Next NPR 500,000 | 10% |
| Next NPR 1,000,000 | 20% |
| Next NPR 1,500,000 | 27% |
| Above NPR 4,000,000 | 29% |

These tax slabs and the SSF rates are stored in fiscal-year configuration
records, rather than embedded in the calculation logic. FY 2083/84 is seeded
with employee SSF at 11% and employer SSF at 20%.

- Active allowances recur monthly; each has its own taxable setting. Overtime
  is hours × hourly rate × multiplier, defaulting to 1.5.
- A one-time reimbursement is paid only in its configured period. A recurring
  reimbursement is paid from its start period through its optional end period.
  Either can be marked taxable.
- Employee SSF is deducted only for SSF employees; employer SSF is recorded as
  employer cost. SSF employees receive an annual taxable-income reduction based
  on employee SSF contributions, subject to the configured optional cap.
- TDS projects recurring taxable earnings at their full monthly rates for
  twelve months, with one-twelfth of the projected annual tax withheld each
  period. Current-period overtime and taxable one-time reimbursements add their
  incremental annual tax in that period. `taxable_income` on a slip is this
  annual projection expressed as a monthly equivalent; it may differ from
  taxable earnings paid in that period.
- Basic pay, active allowances, SSF, and secret salary are prorated by eligible
  calendar days when an employee joins partway through a month. Reimbursements
  are paid according to their configured periods.
- Advances are recovered starting the month after issue, up to the scheduled
  repayment and outstanding balance. Recovery cannot reduce pay below zero
  after SSF, TDS, and the security-fund deduction.
- The in-house security fund is separate from SSF and can be configured against
  basic pay or gross earnings; it defaults to 0% of basic pay. Secret salary is
  excluded from employee gross pay, net pay, SSF, TDS, and the employee payslip;
  it appears only in the admin employer-cost view.

The caller selects the fiscal-year configuration for each run; the app does
not map Gregorian periods to Nepali fiscal years automatically. TDS does not
reconcile year-to-date withholding, salary changes, or the actual remaining
fiscal-year months. These are explicit assumptions for this mini system.

## API and access model

The API is available at `http://localhost:8000`; its interactive documentation
is at `/docs`. Admin operations use the demo header `X-Role: admin`. The role
selector demonstrates employee-safe payslip output, but it is not
authentication and does not bind an employee to their own records.

Key endpoints:

- `/api/employees` — employee records and employment-group filters.
- `/api/employees/{id}/allowances`, `/advances`, and `/reimbursements` — dynamic
  compensation inputs.
- `/api/configurations/fiscal-years` — versioned SSF, security-fund, and tax
  rules.
- `/api/payroll/runs` — create and list payroll runs; a run includes its slips.
- `/api/payroll/runs/{id}/cost-report` — internal employer-cost report.
- `/api/payroll/slips/{id}` — employee-safe payslip data.

## Tests

After the first run has created the virtual environment:

```bash
cd backend
.venv/bin/python -m pytest -q
```

Frontend checks:

```bash
cd frontend
npm run lint
npm run build
```

## Known limitations

This is a local demonstration app: authentication, approval workflows,
automatic Nepali fiscal-year mapping, and year-to-date tax settlement are not
implemented. Review the documented tax assumptions before using calculations
for real payroll.
