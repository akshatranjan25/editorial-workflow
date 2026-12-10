# AI Prompts Log

These excerpts record representative project prompts and decisions; credentials and private keys
are intentionally excluded. The handoff and verification results are in [SUBMISSION.md](../SUBMISSION.md).

1. **Planning and implementation:** “Use this assignment description to understand the problem, follow all the directions and keep code as simple as possible but still standard ... Make as few changes as required and only phase wise ... make timely commits and push after work in phase done ... make documentation parallely.”
   - The initial plan allowed `user_metadata` as a role source. That did not grant a trusted role; the implementation was changed to accept only Supabase `app_metadata.role`.
2. **Interface design:** “Redesign the entire editorial workflow app around a cohesive ‘Modern Newsroom’ design system stored in CSS variables ... apply it consistently across all pages.”
3. **Render start command:** “uvicorn app.main:app --host 0.0.0.0 --port $PORT Is this correct command?”
4. **Deployment audit:** “Check for fully deployed on vercel with frontend root ... and render on backend root ... See which features and tasklist of 10 given in original assessment is working or not.”
   - The deployment check found the frontend was calling localhost; `NEXT_PUBLIC_API_URL` was set to the Render API URL. In this final pass, an initial browser-check snippet failed because the tool did not provide the global `URL`; it was corrected to use `page.url()`, and six protected routes then redirected to sign-in.
5. **Local acceptance:** “first verify all 10 are working locally and then push to github ... ensure whole code project is error free and implemented for the given tasks.”
   - The acceptance pass found and fixed bulk-unpublish state handling, editor article creation, and missing section editing/article views.
6. **Deployment constraints:** “use deployed services directly if needed but keep github pushes clean and documented.”
7. **Role diagnosis:** “in supabase auth user have role assigned one editor and one writer, what is the cause of unassigned in the signed in dashboard?”
   - The role was present in user-editable metadata, while authorization expects trusted `app_metadata.role`; role provisioning and seed IDs were corrected.
8. **Role data follow-up:** The user supplied a `raw_user_meta_data` role excerpt and asked, “run the query in supabase or give it to me.”
   - The role needed to be set in trusted `app_metadata`; the repository setup now recommends a trusted Supabase Auth Admin context and never a browser-side role update.
9. **Hosted writer check:** “Updated vercel env and role in supabase signed in both local running project and deployed with writer role.”
   - The writer's visibility was checked, but this did not prove editor or full workflow behavior.
10. **Current final check:** “Plan first and then do Complete testing for all ten tasks on deployed website ... verify whole repo for final submission ... Write proper tasklist here about what to do stepwise before submission ... check the docs for easy readability conciseness and coherent message.”
   - Hosted testing exercised both roles and all ten goals. It exposed a race that created duplicate overdue alerts; the backend now uses a partial unique index and conflict-safe insertion. After a QA reschedule, authenticated editor and writer views showed one alert; dismissal updated the navigation count immediately, and a due scheduled article published successfully.
