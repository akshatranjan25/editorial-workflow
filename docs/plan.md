# Implementation Notes

## Build sequence
1. Establish trusted identity, role checks, and persistent schema first.
2. Implement sections, assignments, article transitions, revisions, and timeline events.
3. Add server-side search, bulk actions, calendar export, dashboard queries, and alerts.
4. Build the role-aware interface on top of those API rules, then deploy and verify both roles.

Authorization and persistence came before interface work so the browser could not become the
source of truth for access or workflow rules. Optional stretch ideas were left out to finish and
verify the ten required goals.

## Verification
- Backend: 10 unit tests pass with `python -m unittest discover -s tests -v`.
- Frontend: `npm run lint` and `npm run build` pass. Next.js emits a non-blocking
  `partialPrefetching` configuration warning.
- Hosted: the ten-goal acceptance results and remaining submission checklist are in
  [SUBMISSION.md](../SUBMISSION.md).
- The additive Alembic migrations are applied to the configured Supabase project. Migrations and
  seed data are not run automatically at service startup.

## Author-only fields
Actual time spent was not tracked reliably, and the personal “least happy with” reflection must
come from the author. Fill both in from personal records before submission; do not estimate or
invent them.
