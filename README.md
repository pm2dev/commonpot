# Commonpot

Commonpot helps you decide which bills to pay today, how much to set aside until your next paycheck, and what you can still spend.

The public home page shows a sample paycheck and bill breakdown. It works without a database, Railway account, or environment variables. See the [technical architecture](docs/architecture.md) and [database design](docs/database-design.md) for the planned application.

[Set up invitation-only accounts](docs/invitations.md) to sign in and open a private workspace. This requires PostgreSQL, Better Auth settings and SMTP for issuing invitations.

## Run locally

Use Node.js 24 and npm. If you use nvm, run `nvm use` in the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the server with Ctrl+C before running the checks.

## Verify changes

```sh
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run build
```

Install Chromium once and again after Playwright upgrades. The smoke tests start a local server on port 3100 and check touch and keyboard interaction at 390px and 768px. Run `npm start` after a successful build to preview production locally.

## Local PostgreSQL

Use Node 24, Docker with Compose v2 and a running Docker engine. After `npm ci`, run these commands at the repository root.

```sh
npm run db:init
npm run db:up
npm run db:migrate
npm run test:db
```

- **Initialize once.** The first command creates an ignored `.env.db` from [.env.example](.env.example) with three random passwords. It refuses to overwrite an existing file. Change `DB_PORT` there before startup if port 55432 is busy. Keep the file private and use synthetic data only.
- **Start and migrate.** PostgreSQL 18.7 listens on 127.0.0.1. The first startup creates the logins. The bootstrap administrator initializes the volume, `pot_migrator` owns the schema, and `pot_app` has data access only. Use the corresponding password from `.env.db` and database `commonpot`. Never give the web app the migration or administrator credentials.
- **Verify.** The database test also runs independently after `npm ci` with Docker running. It starts its own temporary Compose project on a random port, applies migrations twice, checks synthetic data and permissions, and removes that project and volume.
- **Stop and resume.** Run `npm run db:down` to retain the database. Use `npm run db:up` and `npm run db:migrate` when returning. Changing passwords in the file alone does not update an existing volume.

### PostgreSQL 18.7 and readiness

Local Compose and CI use the same PostgreSQL 18.7 release observed on Railway development. If upgrading from version 16, stop the previous Compose service before starting 18.7. The new `pg18` volume is independent of the old `data` volume. Keep your old volume intact and use a logical dump and restore for any records you need. Never attach a 16 data directory directly to version 18.

The example home page still works without a database. For a local readiness check after migration, use the following command in place of `npm run dev`. Only the runtime password and port pass to Next.js.

```sh
( . ./.env.db && APP_PASSWORD="$APP_PASSWORD" DB_PORT="$DB_PORT" npm run dev )
```

Visit [/api/health](http://localhost:3000/api/health). Expect HTTP 200 with a working runtime connection and migrated account table, or HTTP 503 when unavailable. See the [Railway runbook](docs/railway.md) for deployment checks.

### Reset the disposable database

The first command below permanently deletes this local Compose project's database volume. Use it only when you intend to discard all local database records. Keep `.env.db` for the new volume.

```sh
docker compose --env-file .env.db down --volumes
npm run db:up
npm run db:migrate
```

### Change the schema

Edit [db/schema.ts](db/schema.ts), then run `npm run db:generate -- --name=describe_change`. Review generated SQL under `drizzle/`, include explicit grants for runtime access where needed, and commit both SQL and metadata. Preserve applied migrations. Run the migration and database tests again. The [reference model](docs/database-design.md) illustrates future features. The initial migration covers workspaces and account opening balances only. Row policies use a transaction-local `pot.user_id` and hide rows when it is absent. The tests use synthetic identities. Connecting this value to a verified Better Auth session and enforcing access in the web app come later.

## Hosted prototype

[Try the interactive proof of concept](https://commonpot-budget.wepm-7190.chatgpt.site/). The following walkthrough describes the hosted prototype. Full planning and CSV imports are scheduled for later development phases.

## Start with Payday

Open **Payday** to explore the example plan, or select **Use my numbers** to plan around your own paycheck. Commonpot groups bills by when they’re due.

| Group | Which bills belong here? |
| --- | --- |
| Pay now | Overdue bills and anything due by the day after payday |
| Set aside | Later bills due on or before your next payday |
| Review next payday | Bills due after your next paycheck, looking one month ahead |

In the example, you have **$1,475** available. Rent is due tomorrow ($825), and electricity ($92) and a streaming renewal ($16) are due before your next paycheck. That leaves **$542** after covering all three bills.

To add a bill, type a sentence such as “My electric bill is $92 and due December 22” or use your keyboard’s dictation. Select **Review bill** to check the details before saving.

## Manage a monthly budget

1. **Plan** — Enter your starting balance, expected income, and spending limit. Include recurring bills in that limit.
2. **Activity** — Add income and expenses manually or import a CSV. Filter by **Personal** or **Work** to see the total change for each group.
3. **Recurring bills** — Track monthly or yearly bills and subscriptions. To mark a bill paid, open its payment in **Activity** and link it to the bill.
4. **Home** — Compare spending against your limit, check upcoming bills, and see how your current balance compares with the month-end estimate.

The estimate reserves money for recurring bills that haven’t been marked paid. It spreads the remaining planned income and spending across the month. The balance chart shows where recorded activity ends and the forecast begins.

## Import activity

Select **Import activity** to download an example CSV or choose your own file. The first three columns are required. The optional `Tag` column accepts `Personal` or `Work`.

```csv
Date,Description,Amount,Tag
2026-12-01,Paycheck,2100.00,Work
2026-12-02,Groceries,-87.45,Personal
```

Choose whether your file uses negative or positive amounts for spending. The example above uses negative amounts. Commonpot skips transactions you’ve already added.

## Prototype notes

- The site saves your budget in the current browser on this device.
- Saving a monthly plan or importing activity replaces the example budget.
- The email reminder is a sample. Commonpot does not connect to your inbox.

## License

[MIT](LICENSE)
