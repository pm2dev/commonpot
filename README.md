# Commonpot

Commonpot helps you decide which bills to pay today, how much to set aside until your next paycheck, and what you can still spend.

The local Next.js app shows a sample paycheck and bill breakdown. It works without a database, Railway account, or environment variables. See the [technical architecture](docs/architecture.md) and [database design](docs/database-design.md) for the planned application.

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
