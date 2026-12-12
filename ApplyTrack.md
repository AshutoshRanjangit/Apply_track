# ApplyTrack | ChiSquareX implementation brief

**Goal** — Build a personal job and internship tracker that a student can install on a phone, use on a laptop, and return to after signing out. A user finds roles and applies elsewhere. ApplyTrack keeps their records private and answers three questions.

- Where have I applied?
- Which stage has each application reached?
- What do I need to do next?

**Submission target** — 12 December 2026, 9 p.m. IST. Protect 8–9 p.m. for release work. If starting later, adapt the plan to the remaining time and report any missed target honestly.

**Scope assumption** — The proposed deliverable is an installable progressive web app (PWA) with a backend and database. An APK, native project or app-store release would require a separate build. The official assignment rubric was unavailable when this brief was written. Check any supplied rubric before choosing the platform.

## 1. Instructions for Codex

Read this file completely. Inspect the repository, AGENTS.md, assignment materials, existing changes, dependencies and scripts. Summarize the approach in a few lines, then implement the working product in the current project. Preserve existing work. Follow the actual assignment where it differs from this proposal and flag consequential differences.

Work through the milestones below without waiting for approval between routine steps. Ask early if a missing credential or platform requirement blocks work. Continue independent tasks. Keep secrets out of chat and source control. Prepare the deployment configuration locally. Leave commits, pushes and public deployment to the owner unless separately authorized.

At each milestone report the usable flow, checks actually run and any blockers. Finish with exact run commands, verified results, remaining limitations and deployment status. Mark checklist items complete only after verification.

## 2. Build order and time budget

Read the clock in Asia/Kolkata. Allocate the time remaining before 8 p.m. approximately as follows. If time is tight, simplify styling and remove extras first. Keep ownership checks, database persistence and validation.

| Share | Deliverable | Exit check |
|---|---|---|
| 15% | Scaffold, environment validation, database and migrations, production build setup | Fresh database migrates and health check succeeds |
| 25% | Account creation, session handling, create and list applications | Add one record and see it after a new login |
| 20% | Detail, edit, delete, search, filters and sorting | Find a specific record, update it and verify the change after reload |
| 20% | Dashboard, next actions and date handling | Counts and deadlines match a small known dataset |
| 20% | Mobile layouts, PWA, accessibility, integration tests and build verification | Core acceptance checks pass against a production build |

During the first phase identify the production host, database configuration and any missing access. Run a production build early. Add tests alongside each feature. Begin extras only after the core passes and there is enough time to finish and retest one feature.

| IST | Final hour |
|---|---|
| 8:00–8:20 p.m. | Freeze features. Run migrations and release through an authorized workflow, or verify the production build locally and provide deployment steps. |
| 8:20–8:40 p.m. | Test with two accounts, mobile viewport, deep links and a fresh login. Fix release blockers. |
| 8:40–9:00 p.m. | Check README, demo, screenshots and submission links. Leave time to submit. |

## 3. Product walkthrough

A student saves a Backend Intern role at Example Labs. After applying through the employer's site, they select Applied and enter the date. An assessment invitation arrives. They change the stage to Assessment and schedule “Submit coding test” for tomorrow at 6 p.m. The dashboard shows the task. After submission, they mark it done. A later interview can be scheduled on the same record without re-entering the company.

Each account starts empty. Provide an explicit **Load sample applications** option for reviewers. Label sample data, scope it to the current account and make repeat clicks safe. Never insert samples automatically. Job discovery, application submission, recruiter accounts, automated email, resume processing and external calendar sync are outside the initial scope.

## 4. Architecture

Use a single Node service and one PostgreSQL database. In production the service serves the built React files and the API on the same origin. This keeps session cookies and deployment simple. In development, proxy /api through Vite to the Node server. Reuse equivalent working infrastructure if present.

```mermaid
flowchart TD
    UI["React PWA on phone or laptop"] -->|HTTPS| Web["Node and Express"]
    Web -->|Static files| Assets["React build and manifest"]
    Web -->|Account requests| Auth["Better Auth"]
    Web -->|Private requests| Guard["Session and input checks"]
    Guard --> Service["Applications and dashboard"]
    Auth --> DB[("PostgreSQL")]
    Service -->|Owner-scoped queries| DB
```

| Layer | Proposed tools | Responsibility |
|---|---|---|
| Client | React, TypeScript, Vite, React Router | Screens, navigation, forms, responsive layout and install experience |
| API | Node.js, Express, TypeScript | HTTP routing, session checks, errors, production static hosting |
| Authentication | Better Auth with PostgreSQL adapter | Email/password accounts, password hashing, sessions and sign-out |
| Data | Drizzle ORM, PostgreSQL, versioned migrations | Constraints, user-scoped queries and aggregation |
| Shared contract | Zod and inferred TypeScript types | Field limits, enum values, query validation and response shapes |
| Verification | Vitest, Supertest, Playwright | Rule tests, API tests and browser journeys |

Use one package manager and commit-ready lockfile. Pin compatible runtime and dependency versions after checking the installed tools. Keep one root set of scripts. No separate worker is needed for in-app reminders.

### Suggested layout

| Path | Contents |
|---|---|
| web/src/pages/ | Login, sign-up, dashboard, application list, detail and editor |
| web/src/components/ | Navigation, form fields, stage badge, action list and confirmation dialog |
| web/src/lib/ | API client, session state, date formatting and error handling |
| web/public/ | Manifest, app icons and static assets |
| server/src/ | Express setup, startup, environment checks and static fallback |
| server/src/auth/ | Auth configuration and session middleware |
| server/src/applications/ | Routes, business rules and owner-scoped database access |
| server/src/dashboard/ | Aggregate counts, recent records and action queries |
| server/src/db/ | Connection pool, auth schema and application schema |
| shared/ | Request validators, status definitions and response contracts |
| migrations/ | Reviewed, ordered database changes including auth tables |
| tests/ | Integration fixtures and browser workflows |

### What happens on an edit

1. The form submits only changed, editable fields to PATCH /api/applications/:id.
2. The server reads the session, validates the ID and loads the row using both application ID and session user ID.
3. Merge the patch with the stored record and validate the resulting state. Update with the same ownership condition. If history is enabled, write its event in the same transaction.
4. Return the saved row. Refresh the detail, list and dashboard data. Show success after the server confirms.
5. On failure preserve the draft and display an actionable error. Never silently retry an ambiguous create request.

## 5. Screens and interactions

| Route | Required experience |
|---|---|
| / | Resolve the session, then direct to login or dashboard |
| /signup and /login | Email and password fields, show/hide password, pending state, useful errors and links between forms |
| /dashboard | Four counts, overdue actions, next seven days, five recent records and Add application |
| /applications | Company or role search, stage filter, sort, clear filters, result count and pagination |
| /applications/new | Short form with company, role and stage first. Reveal optional fields without crowding the screen. |
| /applications/:id | All details, safe external job link, stage control, edit, next action, mark done and delete |
| /applications/:id/edit | Pre-filled form, save, cancel and warning before discarding unsaved edits |

Use a small desktop sidebar and mobile navigation with Dashboard, Applications and an obvious Add action. Make sign-out easy to find. Desktop rows show company, role, stage, applied date and next action. Mobile cards put the company and role first, followed by stage and deadline. Keep filters in URL query parameters when returning from a detail view.

Use a light neutral background, dark text and one primary accent. Pair stage colors with text. Use visible keyboard focus, explicit field labels, readable dates, comfortable touch targets and logical tab order. Restore focus after closing dialogs. Check 360 px phone and 1280 px laptop widths. Avoid horizontal page scrolling.

Show distinct states for first use, no search matches, loading, server failure and expired session. A first-time user should see Add application and optional demo data. A filtered empty list should offer Clear filters. Confirm deletion by naming the company and role. Disable repeated submissions while saving.

### Open an application by company name

Make each company name a visible, keyboard-accessible link to /applications/:id from the list, mobile cards, recent applications and action reminders. Use the application ID even if the company appears twice. Include the role in the accessible link name. Keep the external posting behind a separate **View original job** link.

Show the role, company, location, work mode and current stage at the top. Put the next action and deadline immediately below, then notes and saved/applied dates. Keep Edit and Mark done within easy reach. Back restores the previous search, filters, page, focus and scroll position. A direct visit or refresh must work without list state. Provide a link back to Applications for direct visits.

## 6. Database and business rules

Use the authentication library's generated user, account, session and verification schema. Review its migrations and use the exact user ID type for foreign keys. One user owns many applications. Each application has at most one pending action in the first release.

| applications column | PostgreSQL type | Rules |
|---|---|---|
| id | uuid | Primary key, generated on server or in database |
| user_id | Matches auth user ID | Required foreign key, supplied by session, cascade on account deletion |
| company | varchar(120) | Trimmed, 1–120 characters |
| role | varchar(160) | Trimmed, 1–160 characters |
| status | text | Required, constrained to the seven values below |
| job_url | text | Nullable, absolute HTTP or HTTPS URL, at most 2,048 characters |
| location | varchar(160) | Nullable |
| work_mode | text | remote, hybrid, onsite or unspecified, default unspecified |
| applied_on | date | Null for Saved, required for all submitted records |
| next_action | varchar(160) | Nullable, nonblank when scheduled |
| next_action_at | timestamptz | Nullable, must be set or cleared with next_action |
| notes | text | Optional plain text, at most 5,000 characters |
| sample_key | text | Nullable stable key for each demo fixture |
| created_at, updated_at | timestamptz | Server-managed, set on insert, refresh updated_at on change |

Index (user_id, updated_at DESC), (user_id, status) and (user_id, next_action_at) for scheduled rows. Enforce uniqueness on (user_id, sample_key) for sample records. Allow multiple genuine applications to the same company. Apply database checks for stage, work mode, action pairing and applied date presence.

### Stage and date rules

- Store status as saved, applied, assessment, interview, offer, rejected or withdrawn. Show readable labels. Saved means a bookmarked opportunity. Withdrawn means a previously submitted application.
- Allow skipped stages and corrections. When leaving Saved, suggest today's local date and allow correction. Reject future application dates using the user's local calendar. Moving back to Saved requires confirmation to clear the submission date.
- Rejected and Withdrawn clear the pending action after warning the user. An Offer can have an acceptance deadline. A Saved role can have an application deadline. On other stage changes allow the user to keep, replace or clear the task.
- Mark done clears both action fields without changing the stage. The initial version tracks one pending action and does not retain completed tasks.
- Keep appliedOn as YYYY-MM-DD throughout. Send action timestamps with an explicit offset or Z. Store instants in PostgreSQL and render in the device time zone. Send the browser's IANA zone in X-Time-Zone for local date validation. Validate the zone and default to Asia/Kolkata if absent.
- Convert a local datetime input to an instant once. For example, 13 Dec 2026 at 6 p.m. IST is 2026-12-13T12:30:00Z. Show the zone near the picker. Allow past actions so users can record overdue work.

### Dashboard definitions

Compute across the signed-in user's entire dataset, independent of list filters and pagination. Use a single server time for both action lists.

| Metric | Definition |
|---|---|
| Submitted | Every record except Saved, including closed submissions |
| Active | Applied, Assessment or Interview |
| Interviews | Currently Interview, a subset of Active |
| Offers | Currently Offer |
| Overdue | Pending action strictly before now |
| Upcoming | Pending action from now inclusive to 168 hours ahead exclusive |
| Recent | Five most recently updated records, including Saved |

Sort dated actions earliest first. Refresh after edits, on returning to the tab and periodically while the dashboard is visible. Later actions remain available in the application list. These reminders appear inside the app.

## 7. API contract

Use JSON and camelCase at the HTTP boundary. Mount the auth handler at /api/auth/* using its supported Express integration. Use its client for email sign-up, sign-in, session retrieval and sign-out. All application, sample and dashboard routes require a valid session.

| Method and path | Behavior | Success |
|---|---|---|
| GET /api/health | Small readiness check including database connectivity | 200 or 503 |
| GET /api/applications | Search, filter, sort and paginate owned records | 200 with items, total, page and pageSize |
| POST /api/applications | Validate and create an owned record | 201 with saved record |
| GET /api/applications/:id | Fetch one owned record | 200 |
| PATCH /api/applications/:id | Validate merged record and update permitted fields | 200 with updated record |
| DELETE /api/applications/:id | Delete one owned record | 204 with empty body |
| GET /api/dashboard | Return counts, overdue, upcoming, recent and serverTime | 200 |
| POST /api/demo | Insert missing sample records for this user in a transaction | 200 with inserted count |

List query parameters are q, status, sort, page and pageSize. Match a literal case-insensitive substring in company or role. Limit q to 120 characters. Accept updated_desc by default, applied_desc or action_asc. Put null dates last and use id as a stable tie-breaker. Default to page 1 and 20 records, maximum 100 per page. Reset the page on filter changes.

Example create request for POST /api/applications

```json
{
  "company": "Example Labs",
  "role": "Backend Intern",
  "status": "assessment",
  "appliedOn": "2026-12-10",
  "workMode": "hybrid",
  "location": "Bengaluru",
  "nextAction": "Submit coding test",
  "nextActionAt": "2026-12-13T12:30:00Z",
  "notes": "Review SQL joins before the test."
}
```

The saved response includes the editable fields, id, createdAt and updatedAt. Omitted PATCH fields stay unchanged. Explicit null clears nullable fields. Reject unknown or server-managed fields. To complete an action send the following patch.

```json
{"nextAction": null, "nextActionAt": null}
```

Return 400 for malformed input, 401 for absent or expired sessions, 403 for rejected origins, 404 for missing or unowned records, 422 for field errors, 429 for rate limiting and 500 for unexpected failures. Use a consistent application error envelope.

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the highlighted fields.",
    "fields": {"appliedOn": "Enter the date you applied."}
  }
}
```

## 8. Privacy, security and reliability

- Derive ownership exclusively from the server session. Scope every query, count, update, delete, history event and export to that account. Never expose whether a different user owns an ID.
- Use the auth library for password handling and session invalidation. Use HttpOnly cookies, Secure in production, appropriate SameSite settings, trusted origins and CSRF protection for cookie-authenticated writes. Limit repeated auth attempts.
- Validate bodies, query values and IDs on the server. Use parameterized queries. Render notes as text. Open validated external links with noopener and noreferrer. Never fetch job URLs on the server.
- Set private responses to Cache-Control: no-store. Clear client data on logout, session expiry or account switch. Prevent old requests from populating the next user's screen.
- Keep secrets on the server. Ignore real environment files. Log request ID, route template, status and duration. Exclude cookies, passwords, tokens, private notes, connection strings and raw request bodies.
- Use transactions for related writes. Show retry options for failed reads. If a save times out, refresh the list before resubmitting to avoid accidental duplicates.

## 9. Installable app experience

Provide a linked web manifest with name ApplyTrack, short name, start URL /, scope /, standalone display, theme and background colors, 192 and 512 pixel PNG icons and a maskable icon. Include an Apple touch icon. Serve over HTTPS in production. Verify the manifest and icon responses in a production build.

Use an install prompt only when supported. Otherwise offer concise browser-specific home-screen instructions when useful. If a service worker is used, cache only versioned static assets. Exclude auth, API and private content. When offline, clearly explain that data access and saving require a connection. Verify launch from the home screen where a device is available. Report any untested installation path.

## 10. Local setup and deployment

For a new project, implement the following root script contract. Adapt names to an existing repository and document the actual commands. Include a lockfile so npm ci works from a clean checkout.

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB_NAME
BETTER_AUTH_SECRET=REPLACE_WITH_A_RANDOM_SERVER_SECRET
BETTER_AUTH_URL=http://localhost:5173
APP_ORIGIN=http://localhost:5173
PORT=3000
NODE_ENV=development
```

These values illustrate .env.example. Use real local settings in an ignored .env. Validate them on startup. Use the public HTTPS origin for both URL settings in production. Keep database credentials and auth secrets out of frontend variables. Support a separate migration connection if the host requires it.

```bash
npm ci
npm run db:migrate
npm run dev
```

The dev script should launch the web client and API together. Provide local PostgreSQL setup instructions or a small Compose file. Use an isolated database for automated tests and block test resets against production.

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
npm start
```

Document any browser installation and test-server prerequisites. The production build should compile the server and client. Serve assets from the generated client directory. Register API routes before the SPA fallback so unknown API paths return JSON errors. Support direct navigation to detail routes.

### Suggested hosting using Render and Neon

1. Prepare one Node web service and a dedicated PostgreSQL database. Reuse an existing deployment setup if suitable. Keep this project's data separate from previous assignments.
2. Configure secrets through the host. Set production origins, TLS database settings and the host-provided port. Bind to the interface required by the host.
3. Install locked dependencies including build tools, then run the build. Run reviewed pending migrations once before release. Avoid schema resets and destructive changes.
4. Start the production server and check /api/health. Verify HTTPS, cookie persistence, direct URL refresh, signup, CRUD and mobile layout on the actual deployment when authorized.
5. If release fails, inspect sanitized logs, keep the last working build available and check schema compatibility before rolling back code. Document any manual steps.

## 11. Verification and acceptance

Use a fixed test clock and one fixture per stage. Give Saved an action tomorrow, Applied an overdue follow-up, Assessment an action exactly now and Offer an action exactly 168 hours ahead. Leave the rest without actions. Expect **6 submitted, 3 active, 1 interview, 1 offer, 1 overdue and 2 upcoming**. Add a second account with unrelated data and verify the first account's results stay identical.

- [ ] A new user sees an empty dashboard. Loading demo data twice produces no duplicates.
- [ ] Create, view, edit, change status and delete work after refresh and a new login. Canceling deletion leaves the record intact.
- [ ] User B gets 404 when reading, patching or deleting user A's record through the API. Verify A's record remains unchanged. Signed-out requests return 401.
- [ ] Reject whitespace-only names, unsafe URLs, invalid dates, unpaired action fields and forged owner IDs.
- [ ] Saved can become Applied. A rejected record loses its reminder. Completing an action leaves the stage intact.
- [ ] Search, filter, sort and pagination work together. Dashboard counts remain independent of filters.
- [ ] Test local midnight in IST, exactly due, exactly seven days ahead and date-only round trips.
- [ ] A failed save preserves inputs. Double-clicking Save creates one record. Logout clears the previous account's data.
- [ ] Keyboard users can complete the main flow. A narrow phone layout has no clipped controls.
- [ ] Fresh migrations, lint, type checks, automated tests and production build pass. Record failures and skipped checks accurately.
- [ ] Verify installation where supported, direct-route reload and a production smoke test. Label local-only results clearly.

- [ ] Create two roles at Example Labs. Open each company link by keyboard and by touch. Verify that notes and deadlines belong to the selected role. Refresh, then return to the filtered list without losing position.

## 12. Extra features if ahead of schedule

Add each feature only when the preceding version is stable. Finish its tests before moving to the next. Keep unfinished controls out of the submission.

| Priority | Feature | Completion criterion |
|---|---|---|
| 1 | Detailed application view | Upgrade the existing company link destination using the steps below. Ship only finished sections. |
| 2 | Kanban board | Group by stage and reuse the existing update rules. Provide keyboard and touch controls. Add drag-and-drop if time permits. |
| 3 | Status history | Store application ID, previous stage, new stage and timestamp in the same transaction as the edit. Check ownership through the parent. Show only recorded events. |
| 4 | CSV export | Export the current user's filtered results across pages. Quote and escape cells and neutralize spreadsheet formulas, including leading whitespace tricks. |
| 5 | Dark mode | Follow system preference by default, persist an override and verify contrast. |
| 6 | Calendar | Display actions on local dates, allow month navigation and open the correct application. |
| 7 | Analytics | Show real counts by stage or submissions by week. Use history for historical transitions and avoid invented conversion rates. |

### First optional feature — richer application details

Use the reference screenshots for the layout. Keep ApplyTrack's existing stages. Build these additions in order and stop at a working boundary before the release window.

1. **Header and progress.** Show compensation, personal interest rating and source alongside the existing header. Display Saved → Applied → Assessment → Interview → Offer as a selectable stage bar. Highlight the current stage only. Skipped stages must never appear completed without recorded history. Offer Rejected and Withdrawn separately under Close application. Reuse the normal stage validation and confirmation flow. Use a compact stage selector on phones.
2. **Guidance and dates.** Show one collapsible suggestion based on the stage. For Applied, offer a follow-up seven days after applying. For Assessment, suggest scheduling the test. For Interview, suggest preparing questions. For Offer, suggest recording the decision deadline. Let the user review the date and time before saving. Ask before replacing an existing task. Hide suggestions for closed records. Show saved, applied and scheduled dates using the existing fields.
3. **Notes and checklist.** Keep the existing notes editor. Allow adding, checking, unchecking and deleting preparation tasks. Compute progress from completed items divided by total items. For an empty list show “Add your first task”. Checklist progress is independent of application stage and scheduled reminders.
4. **Contacts and documents.** Let users save a recruiter's name and email and labeled links to a resume or cover letter. Provide editable follow-up text with Copy. Do not send email or introduce file hosting. Only display controls for implemented features.

**Data contract.** Add nullable fields through a migration as each section ships. Use compensationText (up to 100 characters, e.g. ₹40,000/month or ₹12–16 LPA), interestRating (integer 1–5, clearable) and source (up to 100 characters). For small personal lists use validated JSONB arrays defaulting to empty arrays on the application row. Checklist items contain id, text and done. Contacts contain id, name and email. Documents contain id, label and an absolute HTTP or HTTPS URL. Limit each collection to 50 entries and validate every item. Reuse the protected detail GET and PATCH endpoints, omit these collections from list results and refresh after writes. Keep each optional section independent of the core form.

**Example demo.** Tap Example Labs for Backend Intern. The page shows ₹40,000/month, a four-star interest rating, Assessment and tomorrow's coding test. Checking “Review SQL joins” changes the checklist from 0/2 to 1/2. Reopen the record to verify persistence. Check that a different role at Example Labs remains unchanged and that a second account cannot access the details.

## 13. Submission and 90-second demo

Prepare a README with the product description, screenshots, architecture, prerequisites, setup, migrations, scripts, deployment, PWA installation and limitations. Include .env.example, migrations, lockfile, tests and a short DECISIONS.md covering the single service, session ownership, one pending action and deferred features. Verify the official submission format separately. Report only URLs that exist.

| Time | Demo |
|---|---|
| 0–15 seconds | Sign in and show the dashboard with labeled sample data. |
| 15–35 seconds | Add Example Labs, select Applied and enter the submission date. |
| 35–55 seconds | Move it to Assessment and schedule tomorrow's coding test. Show the upcoming action. |
| 55–75 seconds | Search for the company, refresh, reopen it and mark the task done. |
| 75–90 seconds | Show the mobile layout and sign into an empty second account to demonstrate privacy. |

**Final handoff** — List implemented features, commands actually run, verified outcomes, deployment status, missing credentials or manual steps and any difference from the supplied assignment. Distinguish completed features from proposed extras.
