# ApplyTrack

A private job and internship tracker for students. Save a role, record when you applied, change its stage, and keep one dated next action with each application. The dashboard shows submitted and active applications, interviews, offers, overdue work and actions due in the next seven days.

## Run locally

Use Node.js 24.14.1 or a newer 24.x release and npm. From the project root:

```sh
npm ci
npm run setup
npm run db:migrate
npm run dev
```

Open **http://localhost:5173**. Create an account. Choose **Add application** to start with your own data or **Load sample applications** to add seven labeled records. Sample loading is optional and repeatable. The local setup creates an ignored `.env` with a random secret and uses persistent embedded PostgreSQL in `.local/db`. Stop the server before opening the same embedded database in another process, including the migration command.

For a standalone PostgreSQL database, set `POSTGRES_PASSWORD` in your shell, run `docker compose up -d postgres`, and set `DATABASE_URL` in `.env` to `postgresql://applytrack:<encoded-password>@localhost:5432/applytrack`. Run the migration and dev commands above. Alternatively supply a dedicated managed PostgreSQL connection. A separate `MIGRATION_DATABASE_URL` takes precedence for migrations.

## Workspace features

Open a company to edit compensation, interest and source, schedule a suggested action, maintain a preparation checklist, save recruiter contacts and document links, or copy a follow-up message. Stage history starts with the first change after the upgrade. The board supports stage moves by keyboard, touch or drag and drop. The calendar groups pending actions by the device’s local date, and Analytics counts applications by current stage. Use **Export CSV** on the filtered application list for all matching records. Choose **Appearance** to follow system settings or keep a light or dark theme.

For an existing deployment, apply migrations 002 and 003 with the normal migration command before starting the new service. Existing accounts and applications are preserved.

## Screens

![Dashboard displaying stage totals, upcoming work and recent applications](docs/screenshots/dashboard.png)

[View the 360 px mobile application list](docs/screenshots/mobile.png)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run setup` | Create the local environment, preserving an existing one |
| `npm run db:migrate` | Apply pending versioned SQL in a transaction |
| `npm run dev` | Start Vite on 5173 with an API proxy to Express on 3000 |
| `npm run lint` | Check JavaScript and enforce TypeScript unused-symbol checks |
| `npm run typecheck` | Type-check browser, server and test sources |
| `npm test` | Exercise the API with a fixed clock and an isolated in-memory database |
| `npm run build` | Compile the Node service and bundle the React client |
| `npm run preview` | Run the built service against local data at http://localhost:4173 |
| `npm run test:e2e` | Test the built service at 127.0.0.1:4197 using a fresh in-memory database |
| `npm start` | Run the compiled service with the configured public origin and port |

Build before running preview, browser tests or start. Browser tests use installed Chrome at its default Windows location. On other systems, run `npx playwright install chromium` or set `BROWSER_PATH` to an installed Chromium executable. Browser tests write screenshots with synthetic data only. Their database is disposable and independent of `DATABASE_URL`.

## Architecture and privacy

React and TypeScript run in the browser. Express serves both the API and built assets. Better Auth manages account credentials and database-backed sessions. Kysely executes parameterized PostgreSQL queries. Zod validates server inputs. Every private query includes a user ID from the verified session. Local and hosted modes use the same SQL migrations.

Application dates are calendar dates. Deadlines are instants displayed in the device’s time zone. **Mark done** clears a task and preserves its stage. The dashboard refreshes on tab return and once a minute while visible.

## Install on a phone

Open the HTTPS deployment and select **Install app** when the browser offers installation. In Safari on iPhone, use **Share → Add to Home Screen**. The manifest includes standalone and maskable icons, and the service worker displays a reconnect message when navigation fails offline. Viewing and editing records requires a connection.

## Deployment

The included `render.yaml` defines one Node web service. Create a dedicated PostgreSQL database and configure its TLS connection string as `DATABASE_URL`. Set both `APP_ORIGIN` and `BETTER_AUTH_URL` to the exact HTTPS origin without a trailing slash. Set a random `BETTER_AUTH_SECRET` of at least 32 characters. The blueprint can generate it. Set `NODE_ENV=production` and use the host-provided `PORT`.

1. Install from the lockfile with `npm ci --include=dev` and run `npm run build`.
2. Run `npm run db:migrate` once before starting the release. If the hosting plan lacks a pre-deploy step, run the migration from an authorized environment with database access.
3. Run `npm start`. Check that `/api/health` returns HTTP 200 and `{"ready":true}`.
4. Verify signup, logout, fresh login, an application detail URL after refresh, and installation on a physical phone using the public origin.

The project was prepared locally. Hosted HTTPS, a managed database connection and physical-device installation require owner verification. No official submission rubric or portal link was supplied.

## 90-second reviewer walkthrough

| Time | Action |
| --- | --- |
| 0–15 s | Sign in, load samples and view the dashboard. |
| 15–35 s | Add a role at Example Labs, choose Applied and enter its date. |
| 35–55 s | Change the stage to Assessment. Add “Submit coding test” for tomorrow at 6 p.m. and find it in Next actions. |
| 55–75 s | Search Example Labs. Open the company link for your role, refresh and mark the task done. |
| 75–90 s | Open the list at phone width, then sign in with a fresh account to show the empty workspace. |

See [design decisions](DECISIONS.md) for implementation choices and scope.
