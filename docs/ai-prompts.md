# AI Prompts

This log records the prompts used during development in chronological order, grouped by what each phase was trying to achieve. Credentials, tokens, and private keys are excluded. Verification outcomes are summarized in [SUBMISSION.md](../SUBMISSION.md).

---

## 1. Architecture planning and phased implementation

### Prompt
> "Use this assignment description to understand the problem, follow all the directions and keep code as simple as possible but still standard ... Make as few changes as required and only phase wise ... make timely commits and push after work in phase done ... make documentation parallely."

### What you got
A multi-phase implementation plan covering the FastAPI backend, PostgreSQL/Supabase schema, Next.js App Router frontend, and incremental documentation stubs. For authentication, the initial design read the user's role from Supabase `user_metadata`.

### What you corrected
**Security fix (wrong output):** Supabase `user_metadata` can be modified by an authenticated user from the client, making it unsafe as an authorization source. I updated the backend JWT verification and role checks to accept roles exclusively from trusted `app_metadata.role` claims.

---

## 2. Frontend design system and layout consistency

### Prompt
> "Redesign the entire editorial workflow app around a cohesive 'Modern Newsroom' design system stored in CSS variables ... apply it consistently across all pages."

### What you got
A unified CSS variable palette, typography scale, and layout shell applied across the dashboard, section views, article editor, and history timeline.

### What you corrected
Adjusted contrast and spacing on dense data views (such as the filterable article list and bulk action bar) so status badges and action buttons remained legible without wrapping awkwardly.

---

## 3. Local end-to-end verification across all 10 goals

### Prompt
> "first verify all 10 are working locally and then push to github ... ensure whole code project is error free and implemented for the given tasks."

### What you got
A local verification pass testing every requirement from role boundaries to CSV exports and timeline immutability.

### What you corrected
The local audit surfaced three gaps that were fixed before pushing:
1. Bulk unpublish state handling when mixed eligible and ineligible articles were selected together.
2. Allowing editors to create articles directly inside sections.
3. Missing section editing controls and section-scoped article listing views.

---

## 4. Render deployment configuration

### Prompt
> "uvicorn app.main:app --host 0.0.0.0 --port $PORT Is this correct command?"

### What you got
Confirmation that binding to `0.0.0.0` and reading Render's dynamic `$PORT` environment variable is the standard start command for FastAPI web services on Render.

### What you corrected
Added this exact start command into `render.yaml` alongside separate environment variables for `DATABASE_URL` (transaction pooler, port `6543`) and `DIRECT_URL` (session connection, port `5432`) for Alembic migrations.

---

## 5. Initial deployment audit (Vercel + Render)

### Prompt
> "Check for fully deployed on vercel with frontend root ... and render on backend root ... See which features and tasklist of 10 given in original assessment is working or not."
>
> *(Follow-up constraint)*: "use deployed services directly if needed but keep github pushes clean and documented."

### What you got
An audit of the live Vercel frontend and Render API against the 10 assignment goals, along with an automated browser check script.

### What you corrected
1. **Environment wiring:** The audit caught that the deployed frontend was still pointing to `localhost` instead of the Render API; configured `NEXT_PUBLIC_API_URL` in Vercel.
2. **Script bug (wrong output):** The initial browser-check snippet failed because the runtime did not expose a global `URL` constructor; replaced it with `page.url()` so route protection checks ran properly across protected routes.

---

## 6. Debugging "Unassigned" role state on Supabase sign-in

### Prompt
> "in supabase auth user have role assigned one editor and one writer, what is the cause of unassigned in the signed in dashboard?"
>
> *(Follow-up after sharing a `raw_user_meta_data` excerpt)*: "run the query in supabase or give it to me."

### What you got
Diagnosis showing that the roles were stored inside `raw_user_meta_data` (client-editable) rather than `raw_app_meta_data`, causing the backend to treat both accounts as unassigned. The initial suggestion offered raw SQL options.

### What you corrected
Instead of running ad-hoc SQL or client-side metadata updates, standardized role provisioning around Supabase's trusted server-side Auth Admin API (`auth.admin.updateUserById(..., { app_metadata: { role } })`), aligned `DEMO_EDITOR_USER_ID` and `DEMO_WRITER_USER_ID` in `seed.py`, and documented that users must re-authenticate to refresh JWT claims.

---

## 7. Hosted role verification and full live acceptance pass

### Prompt
> "Updated vercel env and role in supabase signed in both local running project and deployed with writer role."
>
> *(Final verification prompt)*: "Plan first and then do Complete testing for all ten tasks on deployed website ... verify whole repo for final submission ... Write proper tasklist here about what to do stepwise before submission ... check the docs for easy readability conciseness and coherent message."

### What you got
Initial confirmation of writer-level access, followed by a complete hosted test plan covering both editor and writer accounts across all 10 goals on the deployed Vercel + Render + Supabase stack.

### What you corrected
1. **Expanded test scope:** Recognized that verifying the writer account alone left editor approvals, scheduling, and section management unverified on production, so expanded testing to cover both roles end to end.
2. **Concurrency bug (wrong output):** Hosted testing exposed a race condition where simultaneous reads generated duplicate overdue alerts for the same scheduled article. Added a partial unique index and conflict-safe insert (`ON CONFLICT DO NOTHING`) in PostgreSQL, and verified that dismissing an alert updates the navigation badge count immediately and that scheduled articles transition to `Published` once their timestamp passes.