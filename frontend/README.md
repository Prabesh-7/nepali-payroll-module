# Naya Payroll frontend

The Next.js employee directory for the local Nepal payroll application.

## Run locally

1. Start the backend API at `http://localhost:8000`.
2. Install frontend dependencies:

   ```bash
   npm install
   ```

3. Configure the API URL:

   ```bash
   cp .env.example .env.local
   ```

   Set `NEXT_PUBLIC_API_URL` in `.env.local` if the backend runs at a different
   address.
4. Start the frontend:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

## Structure

- `app/page.tsx` — employee workspace state and page composition.
- `app/services/` — typed API requests and employee operations.
- `components/employees/` — employee summary, filters, table, and dialogs.
- `components/layout/` — shared application shell.
- `components/ui/` — shadcn/ui primitives.
- `lib/config.ts` and `lib/endPoints.ts` — environment-backed API URL and endpoint definitions.
- `lib/types/` — frontend API models.

The demo role selector is for illustrating employee-safe API responses only; it
does not provide authentication.
