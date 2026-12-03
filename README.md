# Nepal Payroll

A local Nepal payroll application with employee records, configurable fiscal-year
rules, and a Decimal-based payroll calculation API. The backend uses SQLite by
default; no cloud services or paid APIs are required.

## Run locally

Requirements: Python 3.11+, Node.js 18+, and npm.

From the repository root, run:

```bash
python3 scripts/dev.py
```

On first run, the script creates the backend virtual environment, installs
backend and frontend dependencies, and creates `frontend/.env.local` from the
example configuration. It then starts both local services. Press Ctrl+C to stop.
Set `API_PORT` or `FRONTEND_PORT` before the command to use different local
ports; the frontend API URL is set to match the selected API port unless
`NEXT_PUBLIC_API_URL` is explicitly supplied.

- Frontend: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:8000](http://localhost:8000)
- API documentation: [http://localhost:8000/docs](http://localhost:8000/docs)

The database is SQLite at `backend/data/payroll.db` by default. Set
`DATABASE_URL` before starting to use another SQLAlchemy database URL. To
change the frontend API address, edit `frontend/.env.local`.

## Payroll API

Use the interactive docs at `/docs` for complete request and response schemas.
Admin operations use the demo header `X-Role: admin`.

- `POST /api/payroll/runs` calculates and saves a payroll run. The request
  supplies `period` (`YYYY-MM`), `fiscal_year`, optional `scope`
  (`all`, `ssf`, or `non_ssf`), and optional per-employee overtime.
- `GET /api/payroll/runs` lists runs; `GET /api/payroll/runs/{run_id}` returns a
  run and its slips.
- `GET /api/payroll/runs/{run_id}/cost-report` provides the internal employer
  cost view, including secret salary.
- `GET /api/payroll/slips/{slip_id}` returns the employee-safe slip;
  `/api/payroll/slips/{slip_id}/admin` returns the admin version.
- `/api/employees/{employee_id}/allowances`,
  `/advances`, and `/reimbursements` manage compensation inputs.
- `/api/configurations/fiscal-years` manages versioned SSF, security-fund, and
  progressive tax rules.

Payroll runs and slips are saved transactionally. A run cannot be repeated for
the same period and scope, and an employee cannot receive multiple slips for
the same period.

## Calculation rules and assumptions

- Currency calculations use `Decimal` and round to two places using
  `ROUND_HALF_UP`.
- Active employee allowance lines are recurring monthly earnings. Each
  allowance's `taxable` flag controls inclusion in the TDS basis.
- Periods use Gregorian `YYYY-MM`; the caller selects the fiscal-year
  configuration explicitly.
- FY 2083/84 tax slabs are seeded as annual progressive thresholds. Recurring
  taxable earnings are projected for 12 months. Their annual tax is withheld
  in 12 equal monthly amounts. A taxable one-time reimbursement is included
  once, and its incremental annual tax is withheld in the reimbursement cycle.
  The slip's `taxable_income` is the annual projection expressed as a monthly
  equivalent, so it can differ from taxable earnings paid in that cycle.
- Tax projection assumes 12 regular monthly pay periods at the current
  recurring salary. Partial-year employment, salary changes during a fiscal
  year, and year-to-date tax reconciliation are not modeled.
- SSF applies only to SSF-registered employees: employee contribution is
  deducted and employer contribution is an employer cost, both calculated
  from basic pay. Employee SSF contribution reduces the annual taxable basis;
  an optional configured exemption cap can limit that reduction. Non-SSF
  employees receive neither SSF contribution nor SSF tax exemption.
- The in-house security fund is separate from SSF. Its configurable rate uses
  either basic pay or gross earnings; the default is 0% of basic pay.
- Overtime is `hours × hourly_rate × multiplier`; the multiplier defaults to
  1.5 and may be supplied per employee for a payroll run. The current month's
  overtime is treated as recurring in the 12-month tax projection.
- A one-time reimbursement is paid only in its configured start period and
  only once. Recurring reimbursements apply from their start period through an
  optional inclusive end period. Reimbursements are taxable only when marked
  taxable.
- Advances are recovered by issue date, up to each advance's scheduled monthly
  repayment and outstanding balance. Recovery is capped by available pay after
  SSF, TDS, and security-fund deductions.
- Secret salary is excluded from employee gross/net pay, SSF, TDS, and the
  employee-safe payslip. It is included in the admin employer-cost report.
- `X-Role` is only a demonstration switch, not authentication. Employee-safe
  slip responses hide admin fields but are not bound to an authenticated
  employee identity.
- Sample payslips use dummy employee data and the seeded FY 2083/84 rates.

## Validation

```bash
cd backend
.venv/bin/pytest -q
```

## Sample payslips

- [SSF sample](samples/ssf-payslip.html)
- [Non-SSF sample](samples/non-ssf-payslip.html)

## What I would improve with more time

- Add fiscal-year-to-calendar-period mapping and year-to-date TDS settlement
  for partial-year or changing-salary cases.
- Add real authentication and restrict employees to their own payslips.
- Add admin screens for fiscal-year rules and compensation inputs.
- Support company-specific branding and payroll approval workflows.
