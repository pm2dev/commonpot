# Commonpot database design

[Architecture](architecture.md) · [PostgreSQL model](design/model.sql) · [Runnable checks](design/checks.sql)

The register answers **what happened to money**. The budget answers **what the money is for**. Allocating $800 to rent changes the budget. Recording a rent payment changes the register and consumes the reservation. Matching a CSV row to that payment changes its clearance status.

## Relationships

```mermaid
erDiagram
  WORKSPACE ||--o{ ACCOUNT : owns
  WORKSPACE ||--o{ PERIOD : plans
  WORKSPACE ||--o{ SCHEDULE : defines
  SCHEDULE ||--o{ OCCURRENCE : generates
  OCCURRENCE o|--o| BUCKET : reserves
  PERIOD ||--o{ ALLOCATION : records
  BUCKET ||--o{ ALLOCATION : receives
  PERIOD o|--o{ ENTRY : groups
  OCCURRENCE o|--o{ ENTRY : settles
  BUCKET o|--o{ ENTRY : categorizes
  ACCOUNT o|--o{ ENTRY : registers
  ACCOUNT ||--o{ CARD_STATEMENT : reports
  ACCOUNT ||--o{ IMPORT_BATCH : receives
  IMPORT_BATCH ||--o{ IMPORT_ROW : contains
  ENTRY o|--o{ IMPORT_ROW : matches
  BUCKET ||--o{ VENDOR_RULE : suggests
```

The diagram omits the second account on transfers and repeated workspace links. The SQL includes both. Each financial key combines workspace ID and record ID so foreign keys cannot connect different users' records.

## Data conventions

- Use integer cents for a single USD currency in the first version. Return large integers as strings across JSON boundaries. Use calendar dates in the workspace time zone for paydays and due dates, and UTC instants for audit events.
- A schedule's validated recurrence includes unit, interval, optional month days, and an optional end date or count. Two monthly dates differ from every 14 days. Clamp a missing month day to month end and retain the original anchor next month. One-time bills have one occurrence.
- Schedule defaults hold estimation method, usual amount, payment method, provider URL, last four digits, reminder lead time, funding preference and notes. Snapshot these into the occurrence. A unique original date keeps regeneration safe after a due date edit. A null confirmed amount means unverified. A scheduled date is independent of payment and clearance.
- An account can be absent during manual planning. When adding an account, link the existing transaction and reconcile against its opening date. Do not add deposits already included in the opening balance.
- A bucket is a destination for money. One bill occurrence has at most one reservation bucket shared across paychecks. Everyday categories, savings goals and card reserves persist across periods. Use signed allocation changes to preserve the original plan.

## Calculations and invariants

| Measure | Rule |
| --- | --- |
| Register balance | Signed opening balance plus non-void postings effective through the chosen date. Pending purchases count once. |
| Cleared balance | Opening balance plus postings cleared through that date. Reconcile against the statement and review discrepancies. |
| Credit card debt | Track money owed as a negative account balance. Sum each card's positive amount owed without offsetting another card's debt with a credit. |
| Bucket available | Sum allocation changes across periods, subtract linked spending and add refunds. A retained balance needs no new allocation. |
| Left to assign | Opening unassigned cash plus confirmed period income minus net assignments from the funding pool. Released amounts increase this figure. Do not also count existing retained buckets or the same deposit in opening cash. |
| Bill still to cover | Verified amount or estimate less linked payments and remaining reservations, floored at zero. Show unknown amounts explicitly. |
| Daily allowance | Sum everyday availability including negative categories, divide by days until next payday, round down to cents. Show a shortfall for a negative total. At zero days start the next plan. |

### Commands that need application checks

- **Start a period.** Lock the workspace, check dates for overlap, confirm a single primary deposit and settle rollover once. Release a balance with a negative allocation. Move money with equal and opposite entries under one request ID. Offer to cover deficits from the new check or another category. Never create a second expense.
- **Use a card.** A funded $40 grocery purchase reduces groceries by $40 and increases the card payment reserve by $40. Exclude that internal reserve change from new paycheck assignments. Track uncovered spending separately. Paying the card transfers checking funds to the card and consumes its reserve. Count only the purchase in expense reports. A card statement due must account for the existing reserve before asking for additional funds.
- **Confirm an import.** Preview normalized rows in memory. Use account, amount, date and text to suggest candidates. A fingerprint is a search aid because identical legitimate purchases exist. Match either side of a transfer only to its corresponding account. Commit the batch, row decisions and register changes atomically. Retry by request ID. Discard raw uploads.
- **Edit or reverse.** Reverse related reservations and links in the same transaction. Preserve a change history for closed periods. Use effective dates for reporting and period IDs for funding decisions.

## Design validation and limits

Run both files in order in a fresh disposable PostgreSQL 15+ database with permission to create a temporary test role. The model creates a schema. The checks roll back their fixtures. Never run these files against an existing application database.

```sh
psql -X -v ON_ERROR_STOP=1 -d commonpot_design -f docs/design/model.sql -f docs/design/checks.sql
```

The checks exercise split funding, matching rent, everyday allowance arithmetic, card transfers, row visibility and invalid cross-workspace references. They use synthetic records. The SQL is a reference model, not a deployment migration.

Before the first production migration, connect the owner key to the generated Better Auth schema, define invitation records, add reconciliation checkpoints and audited revisions, enforce card-only statement links. Add validated recurrence schemas and tests for calendar boundaries, duplicate requests, refunds, rollover and partial card funding. Restrict runtime grants and verify session scoping with pooled connections on the target PostgreSQL server. The model alone does not enforce those workflows.
