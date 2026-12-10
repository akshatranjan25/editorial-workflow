# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:** https://github.com/akshatranjan25/editorial-workflow.git
- **Live application:** https://editorial-workflow-nu.vercel.app
- **API:** https://editorial-workflow-5aua.onrender.com

## Notes for the reviewer

The Vercel frontend and Render API are deployed. Both demo roles are configured in trusted
`app_metadata`, and the writer's seeded section, article, and dashboard visibility was verified in
the previous hosted check. Seeded owner, assignment, and author IDs were corrected to the actual
Supabase UUIDs. The free Render service may sleep when idle.

In the latest public smoke check, the Vercel sign-in page loaded, Render `/health` and
`/api/v1/health` returned 200, and `/api/v1/openapi.json` returned 200. Unauthenticated article,
section, dashboard, alert, and calendar requests returned 401. These checks do **not** verify the
authenticated workflows. Unauthenticated visits to dashboard, articles, review, archive, sections,
and alerts redirected to sign-in. Hosted editor verification and a full ten-goal browser run are
still required; the demo passwords are intentionally not stored in this repository.

The current working tree also contains lifecycle fixes: editors can approve into the Approved state,
publish due scheduled articles, and review/approve revisions before they replace published content.
These code fixes are not live yet. The additive migration `719c52d901af` has been applied to the
configured Supabase project and the Alembic revision recorded. Push and deploy the updated code
before running the hosted checklist.

## Latest hosted read-only checks

Both shared sessions are authenticated. The writer sees the assigned News and Opinion sections,
five articles, and one overdue alert. The editor sees five sections, six articles, dashboard counts
and eight weekly buckets, plus section-management and bulk-action controls. A server-backed title
search returned 200 with one match. No article, section, assignment, or alert was changed during
these checks.

Two live gaps are confirmed: overdue article #4 offers Unpublish but no Publish action, and a draft
revision on published article #5 exposes Publish directly without its own review/approval steps.
The working-tree fixes address those lifecycle gaps but are not yet deployed. The calendar endpoint
returned 200 with a CSV attachment header, but the browser did not report a completed download; the
frontend now delays object-URL cleanup, which still needs a deployed retest.

## Demo credentials

|    Role    |          Email         | Password |
|------------|------------------------|----------|
| **Editor** | editor@editorial.local | Request access privately |
| **Writer** | writer@editorial.local | Request access privately |

## Stack

| Layer | What you used | Why |
|---|---|---|
| **Frontend** | Next.js (App Router) + TypeScript + Tailwind CSS | Pairs cleanly with Supabase Auth cookies/tokens, supports server-rendered initial views alongside rich client filtering/bulk selection, and deploys easily on Vercel. |
| **Backend** | Python + FastAPI + SQLAlchemy 2.0 (Async) + Alembic | Enforces strict article state transitions, role/author checks, per-item bulk action reporting, CSV calendar export, and immutable timeline logging on the server. |
| **Database** | PostgreSQL (via Supabase) + Supabase Auth | Provides relational integrity across sections, assignments, revisions, and append-only audit events, while Supabase handles email/password auth and transaction pooling. |
| **Hosting** | Vercel (Frontend) + Render (Backend) + Supabase (DB & Auth) | Free-tier friendly setup covering Next.js hosting, Python API hosting, and managed PostgreSQL/Auth with zero upfront infrastructure cost. |

## Goal status

The local acceptance run recorded in `docs/plan.md` covered all ten assessment areas. Hosted
verification is incomplete: only the writer's read/visibility smoke test is recorded from the
previous session. Do not treat the hosted goals as complete until the checklist below is run with
both roles.

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Accounts and roles | Local pass recorded; hosted partial | Both roles can sign in and show different controls. Direct server-side denial cases remain untested. |
| 2 | Sections | Local pass recorded; hosted partial | Writer/editor section visibility and editor controls observed; CRUD actions not run. |
| 3 | Articles inside sections | Local pass recorded; hosted partial | Writer/editor article lists observed; create/edit actions not run. |
| 4 | Article lifecycle | Local pass recorded; hosted failed | Live scheduled article has no Publish action; live draft revision can be published without review. Working-tree fixes are pending deployment. |
| 5 | Section assignments | Local pass recorded; hosted partial | Existing assignments/visibility observed; add/remove actions not run. |
| 6 | Finding articles | Local pass recorded; hosted partial | Server-backed title search returned one match; remaining filters, sorts, and pagination need testing. |
| 7 | Bulk actions and CSV | Local pass recorded; hosted partial | Bulk controls visible; CSV API responded 200 but browser download was not confirmed. No bulk write run. |
| 8 | Dashboard | Local pass recorded; hosted partial | Both dashboards and eight chart buckets render; counts were not reconciled against controlled test data. |
| 9 | History you cannot rewrite | Local pass recorded; hosted partial | Existing timeline is visible and read-only; comments and revision lifecycle events were not created. |
| 10 | Overdue publish alerts | Local pass recorded; hosted partial | Overdue item and navigation badge visible; editor dismiss and re-alert after reschedule not tested. |

## Hosted test checklist (run in order)

Use temporary test credentials obtained privately and a clearly labeled test section/articles.
Do not edit or delete the seeded demo history; timeline events are intentionally retained.

1. **Accounts/roles:** Sign in as each role. As writer, try editor-only actions through the UI and API (approve/publish/schedule/unpublish/archive); confirm rejection. Confirm editor actions work and a writer cannot approve their own article.
2. **Sections:** As editor create, edit, archive, and restore a test section. Confirm it disappears from default views when archived and its articles remain. Confirm writer sees only assigned active sections.
3. **Articles:** As assigned writer create a draft and open it from its section. Confirm an unassigned writer cannot create there. Confirm writers can edit their own drafts and editors can edit any article.
4. **Lifecycle:** Submit Draft → In Review; verify another editor can approve and the author cannot. Test Approved → future Scheduled → Published, immediate publish timestamp, Scheduled/Published → Approved, content edits returning Approved/Scheduled to In Review, and revision Draft → In Review → Approved → Scheduled/Published. Confirm a revision cannot replace live content before editor approval and test at least one illegal move with a clear server error.
5. **Assignments:** Assign a writer to two test sections, verify both are visible, remove one assignment, and verify creation/list visibility follows the updated assignment.
6. **Search/list:** Search one unique title and one body phrase; combine section/status/author filters; test each sort and a later page. Confirm the displayed total equals the server result count.
7. **Bulk/calendar:** Select eligible and ineligible articles together. Verify schedule/unpublish reports success and rejection reason per article without losing successful items. Export CSV and check every Scheduled/Published row includes section, author, and publish time.
8. **Dashboard:** Create known test states/dates and reconcile the four headline counts, status/section breakdowns, and all eight weekly publication buckets.
9. **History:** Check created, status-changed, revision, and comment events and their actor/time. Confirm the UI/API offers no timeline edit/delete operation.
10. **Overdue alerts:** Let a test schedule pass, verify alert list and nav badge, dismiss as editor, then unpublish/reschedule for a new past time and confirm a new alert appears.

## Final actions before sending

1. Review the final diff, confirm no `.env`, generated output, or test credentials are tracked, then commit and push the verified code. The Supabase migration is already applied.
2. Wait for Vercel and Render to deploy; verify the health endpoints and deployed revision workflow.
3. Keep isolated editor and writer sessions available for testing; never put passwords, service keys, or database URLs in Git.
4. Run all ten hosted checks above and replace each pending status with its observed result.
5. Fix failures and repeat affected checks. Re-run backend tests, frontend lint, and the production build.
6. Fill in actual time spent and the personal “least happy with” reflection.

## How much time did you actually spend?

Fill in your actual time spent; it was not tracked reliably in the project notes.

## What would you do next, with another 12 hours?

Automate authenticated browser/API acceptance tests, improve query performance for larger datasets, and add tests for the remaining workflow edge cases.

## What are you least happy with in this codebase, and why?

Fill in your own specific reflection before submitting; this should describe a real trade-off or limitation you would address next.

