# Commonpot technical architecture

Design proposal · [Database design](database-design.md) · [Executable model](design/model.sql) · [Checks](design/checks.sql)

The first release should let someone plan a paycheck on a phone, leave to verify a utility bill, and resume on an iPad. They can start with a deposit and bill amounts alone. Adding an account or importing a statement later must preserve that plan.

## System boundary

Use one Next.js application written in TypeScript with PostgreSQL and Drizzle. The register, imports, and budget share transactions, so keeping them in one service makes atomic updates practical. Use self-hosted Better Auth for identity. Prefer open-source, self-hosted dependencies when their maintenance cost is reasonable.

```mermaid
flowchart TD
  UI["Phone, tablet or desktop"] -->|HTTPS| Web["Next.js pages and route handlers"]
  Web --> Auth["Better Auth"]
  Auth --> Mail["Account email provider"]
  Web --> Guard["Session and workspace checks"]
  Guard --> App["Planning, register, bills and imports"]
  App --> DB[("PostgreSQL via Drizzle")]
  Auth --> DB
```

| Server module | Owns | Example command |
| --- | --- | --- |
| Identity | Invitations, sessions, private workspace provisioning | Accept invitation |
| Schedule | Income, bills, subscriptions, calendar and reminder dates | Verify a statement |
| Planning | Pay periods, allocations, goals, rollover and deficits | Fund rent from two checks |
| Register | Accounts, transactions, transfers and reconciliation | Record a payment |
| Imports | Mapping, vendor rules, candidate matching and review | Confirm selected rows |
| Reports | Read-only balance, debt, allowance and monthly queries | Show debt at month end |

Modules share one database transaction per user action. Imports and bill screens call the register's payment command. Reports derive totals from the same records used by the register. Future bank integrations can produce import candidates through the same review path.

## A payday from start to finish

1. Confirm the primary deposit or select an existing entry. Show expected deposits separately. Start a draft for the period and review prior shortfalls and rollover before activating it.
2. Generate missing calendar items for the visible range. Include bills due on the next payday by default. A one-time override moves the review date without changing the due date.
3. Save the draft before opening the biller's website. On return, verify this occurrence. Recalculate its funding gap and keep the recurring estimate intact.
4. Assign money to bills, everyday spending, savings, or a cushion. Show **Left to assign** separately from **Available to spend**. A zero assignment balance can coexist with a full grocery budget.
5. Record a payment once. Later CSV confirmation links the bank row and clears the entry. For a second job, add confirmed money to the current plan without starting another rollover.

On phones, keep the current total visible above the action bar and use large labeled controls. On tablets, keep the list beside the selected item. Support keyboard navigation, portrait and landscape, and explicit saving, saved, and retry states. Start online only. Avoid storing financial data in persistent browser caches.

## Request and privacy boundaries

- Use invite-only enrollment, verified email, password recovery and optional authenticator codes. Keep authentication tables separate from financial accounts. Create one private workspace per identity. Inviting someone gives no access to the inviter's records.
- Validate every read, write, export and import on the server. Resolve the user from the session, open a transaction, set the transaction-local user context with a bound parameter, and query only the owner's workspace. Never trust a workspace ID from the browser. Use a non-owner database role subject to row policies. Keep migration credentials separate.
- Validate request origin and inputs. Restrict authentication attempts, CSV size and row counts. Do not log descriptions, amounts, CSV content, session identifiers or reset links. Serve authenticated responses privately without shared caching.
- Use a request ID and a revision on edits. Lock the affected plan during rollover or allocation. A retry returns the existing result. A stale phone edit prompts a refresh instead of overwriting an iPad edit. Keep external requests outside the transaction.
- Generate in-app reminders from due dates on load. Defer background notification workers and external bank or email ingestion. Account verification and recovery still need an email provider.

## Deployment and delivery

| Environment | Application and database | Data |
| --- | --- | --- |
| Local | Local Next.js and disposable PostgreSQL | Synthetic fixtures |
| Railway development | Web service and its own PostgreSQL service | Test accounts |
| Railway production | Separate web service, PostgreSQL, credentials and auth origin | Live data |

Use one Railway project with separate development and production environments. Scope the database URL, Better Auth secret, public origin and mail credentials to each environment. Expose only the web service publicly. Use separate cookie scopes. Do not copy production records into development.

For each release, run type checks, domain tests, PostgreSQL integration checks, and phone/tablet browser tests. Apply reviewed Drizzle migrations once in development and test the complete payday workflow. Promote the same revision after review. Apply compatible migrations before switching traffic. Keep a rollback-compatible app build, verify backup restoration in isolation before launch, and postpone destructive schema changes until old builds are retired.

## Implementation order

1. Scaffold the app, database migrations and test runner. Implement invitation, sign-in, workspace isolation and tests with two users.
2. Deliver one complete manual payday flow with a variable bill, split rent, a savings goal, draft recovery and an allowance. Include the minimal register needed to record payments.
3. Add full account reconciliation, CSV previews and matching, vendor rules, debt history and monthly reports.
4. Test rollover, concurrent edits, malformed imports, a restore drill and touch workflows before production.

This is a design. The repository does not yet contain an application, live database, or Railway deployment configuration.
