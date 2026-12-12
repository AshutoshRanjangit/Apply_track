# Implementation decisions

- **One origin and service.** Express serves the compiled React app and API so browser sessions work through one origin. Development uses the Vite proxy.
- **Database and ownership.** PostgreSQL stores accounts, sessions and applications. Kysely is shared by Better Auth and the application queries. Migrations are ordered SQL files. A persistent PGlite database provides a credential-free local start and a disposable in-memory database isolates tests. Production requires a PostgreSQL service and HTTPS.
- **One pending task.** The task label and instant are set or cleared together. Closing a submitted application clears the task. Completing it leaves the application stage intact. Calendar dates remain date-only from editor to API and back.
- **Navigation.** Real company links use record IDs, including when two roles have the same company. The application list stores filters and pagination in the URL. Normal browser navigation supports deep links.
- **Verification.** Node’s test runner exercises the actual HTTP stack and database. Playwright covers the production client, keyboard interaction, touch and phone layout.
- **Deferred scope.** In-app reminders, personal records and account privacy are the core. The board, stage history, filtered CSV export, local action calendar, stage counts and appearance settings are included. External calendar sync, file hosting and native packaging remain outside scope.
