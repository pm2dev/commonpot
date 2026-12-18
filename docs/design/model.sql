-- PostgreSQL design exercise. Run once in an empty disposable database.
-- In the application, reference the generated Better Auth user table from owner_id.
CREATE SCHEMA pot;
SET search_path = pot, public;

CREATE TABLE workspace (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL UNIQUE,
  timezone text NOT NULL,
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD')
);

CREATE TABLE account (
  w uuid REFERENCES workspace NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL, kind text NOT NULL CHECK (kind IN ('checking','savings','card')),
  opening_cents bigint NOT NULL, opened_on date NOT NULL, archived_on date,
  eligible boolean NOT NULL DEFAULT false,
  PRIMARY KEY (w,id), CHECK (kind <> 'card' OR NOT eligible)
);

CREATE TABLE card_statement (
  w uuid NOT NULL, account_id bigint NOT NULL, closing_on date NOT NULL,
  due_on date NOT NULL, balance_cents bigint NOT NULL,
  minimum_cents bigint NOT NULL CHECK (minimum_cents >= 0),
  PRIMARY KEY (w,account_id,closing_on), FOREIGN KEY (w,account_id) REFERENCES account,
  CHECK (due_on >= closing_on)
);

CREATE TABLE schedule (
  w uuid REFERENCES workspace NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL, kind text NOT NULL CHECK (kind IN ('income','bill','subscription')),
  is_primary boolean NOT NULL DEFAULT false, first_on date NOT NULL,
  recurrence jsonb NOT NULL, defaults jsonb NOT NULL DEFAULT '{}',
  account_id bigint, archived_on date,
  PRIMARY KEY (w,id), FOREIGN KEY (w,account_id) REFERENCES account,
  CHECK (NOT is_primary OR kind = 'income')
);
CREATE UNIQUE INDEX primary_income ON schedule(w) WHERE is_primary AND archived_on IS NULL;

CREATE TABLE period (
  w uuid REFERENCES workspace NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  payday date NOT NULL, next_payday date NOT NULL, revision bigint NOT NULL DEFAULT 0,
  opening_unassigned bigint NOT NULL DEFAULT 0,
  state text NOT NULL CHECK (state IN ('draft','active','closed')),
  PRIMARY KEY (w,id), UNIQUE (w,payday), CHECK (next_payday > payday)
);
CREATE UNIQUE INDEX active_period ON period(w) WHERE state = 'active';

CREATE TABLE occurrence (
  w uuid NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  schedule_id bigint NOT NULL, original_on date NOT NULL, due_on date NOT NULL,
  estimate bigint CHECK (estimate >= 0), confirmed bigint CHECK (confirmed >= 0),
  scheduled_on date, review_period bigint, details jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY (w,id), UNIQUE (w,schedule_id,original_on),
  FOREIGN KEY (w,schedule_id) REFERENCES schedule,
  FOREIGN KEY (w,review_period) REFERENCES period
);
CREATE INDEX calendar ON occurrence(w,due_on);

CREATE TABLE bucket (
  w uuid REFERENCES workspace NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL, kind text NOT NULL CHECK (kind IN ('everyday','bill','goal','cushion','card')),
  occurrence_id bigint, card_id bigint, target bigint CHECK (target > 0),
  rollover text NOT NULL DEFAULT 'keep' CHECK (rollover IN ('keep','release','ask')),
  PRIMARY KEY (w,id), UNIQUE (w,occurrence_id), UNIQUE (w,card_id),
  FOREIGN KEY (w,occurrence_id) REFERENCES occurrence,
  FOREIGN KEY (w,card_id) REFERENCES account,
  CHECK ((kind='bill') = (occurrence_id IS NOT NULL)),
  CHECK ((kind='card') = (card_id IS NOT NULL))
);

-- One logical transaction, including both sides of an internal transfer.
CREATE TABLE entry (
  w uuid REFERENCES workspace NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  account_id bigint, to_account bigint, bucket_id bigint, occurrence_id bigint,
  period_id bigint, kind text NOT NULL CHECK (kind IN ('income','expense','refund','transfer')),
  cents bigint NOT NULL CHECK (cents > 0), effective_on date NOT NULL,
  cleared_on date, to_cleared_on date, description text NOT NULL,
  check_no text, note text, voided_at timestamptz, request_id uuid NOT NULL,
  PRIMARY KEY (w,id), UNIQUE (w,request_id),
  FOREIGN KEY (w,account_id) REFERENCES account, FOREIGN KEY (w,to_account) REFERENCES account,
  FOREIGN KEY (w,bucket_id) REFERENCES bucket, FOREIGN KEY (w,occurrence_id) REFERENCES occurrence,
  FOREIGN KEY (w,period_id) REFERENCES period,
  CHECK ((kind='transfer') = (to_account IS NOT NULL)),
  CHECK (kind <> 'transfer' OR (account_id IS NOT NULL AND account_id <> to_account)),
  CHECK (kind <> 'income' OR bucket_id IS NULL),
  CHECK (kind='transfer' OR to_cleared_on IS NULL)
);
CREATE UNIQUE INDEX one_deposit ON entry(w,occurrence_id)
  WHERE kind='income' AND voided_at IS NULL AND occurrence_id IS NOT NULL;
CREATE INDEX register ON entry(w,account_id,effective_on,id);
CREATE INDEX incoming ON entry(w,to_account,effective_on) WHERE to_account IS NOT NULL;

-- Signed changes to reserved funds. Positive assigns, negative releases.
CREATE TABLE allocation (
  w uuid NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  period_id bigint NOT NULL, bucket_id bigint NOT NULL,
  reason text NOT NULL CHECK (reason IN ('initial','move','rollover','correction','card_reserve')),
  delta bigint NOT NULL CHECK (delta <> 0), request_id uuid NOT NULL,
  PRIMARY KEY (w,id), UNIQUE (w,request_id,bucket_id),
  FOREIGN KEY (w,period_id) REFERENCES period, FOREIGN KEY (w,bucket_id) REFERENCES bucket
);
CREATE INDEX allocations_by_bucket ON allocation(w,bucket_id,period_id);

CREATE TABLE import_batch (
  w uuid NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  account_id bigint NOT NULL, request_id uuid NOT NULL, mapping jsonb NOT NULL,
  PRIMARY KEY (w,id), UNIQUE (w,request_id), FOREIGN KEY (w,account_id) REFERENCES account
);
CREATE TABLE import_row (
  w uuid NOT NULL, batch_id bigint NOT NULL, line_no integer NOT NULL,
  fingerprint text NOT NULL, entry_id bigint,
  decision text NOT NULL CHECK (decision IN ('review','skip','new','match')),
  PRIMARY KEY (w,batch_id,line_no), FOREIGN KEY (w,batch_id) REFERENCES import_batch,
  FOREIGN KEY (w,entry_id) REFERENCES entry,
  CHECK ((decision IN ('new','match')) = (entry_id IS NOT NULL))
);
CREATE INDEX candidates ON import_row(w,fingerprint);
CREATE TABLE vendor_rule (
  w uuid NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  pattern text NOT NULL CHECK (length(trim(pattern)) > 0), bucket_id bigint NOT NULL,
  PRIMARY KEY (w,id), UNIQUE (w,pattern), FOREIGN KEY (w,bucket_id) REFERENCES bucket
);

-- Historical balances combine these changes with the account opening balance.
CREATE VIEW posting WITH (security_invoker=true) AS
 SELECT w,id,account_id,effective_on,cleared_on,
        CASE WHEN kind IN ('expense','transfer') THEN -cents ELSE cents END AS delta
 FROM entry WHERE voided_at IS NULL AND account_id IS NOT NULL
 UNION ALL
 SELECT w,id,to_account,effective_on,to_cleared_on,cents FROM entry
 WHERE voided_at IS NULL AND kind='transfer';

-- Lifetime bucket totals include carried funds. A transfer consumes a bucket
-- only when explicitly linked, e.g. settling a card reserve.
CREATE VIEW available WITH (security_invoker=true) AS
 SELECT b.w,b.id,b.kind,coalesce(sum(m.delta),0) AS cents
 FROM bucket b LEFT JOIN (
   SELECT w,bucket_id,delta FROM allocation
   UNION ALL
   SELECT w,bucket_id,CASE WHEN kind='refund' THEN cents ELSE -cents END
   FROM entry WHERE voided_at IS NULL AND bucket_id IS NOT NULL
 ) m ON (b.w,b.id)=(m.w,m.bucket_id)
 GROUP BY b.w,b.id,b.kind;

-- Opening excludes retained balances. Releases are negative allocations.
CREATE VIEW to_assign WITH (security_invoker=true) AS
 SELECT p.w,p.id,p.opening_unassigned
   + coalesce((SELECT sum(e.cents) FROM entry e WHERE (e.w,e.period_id)=(p.w,p.id)
       AND e.kind='income' AND e.voided_at IS NULL),0)
   - coalesce((SELECT sum(a.delta) FROM allocation a WHERE (a.w,a.period_id)=(p.w,p.id)
       AND a.reason <> 'card_reserve'),0) AS cents
 FROM period p;

-- For the non-owner runtime role. No user context means no visible workspace.
ALTER TABLE workspace ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON workspace USING (owner_id=current_setting('pot.user_id',true))
  WITH CHECK (owner_id=current_setting('pot.user_id',true));
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['account','card_statement','schedule','period','occurrence','bucket','entry',
                           'allocation','import_batch','import_row','vendor_rule'] LOOP
   EXECUTE format('ALTER TABLE pot.%I ENABLE ROW LEVEL SECURITY',t);
   EXECUTE format('CREATE POLICY own ON pot.%I USING (w IN (SELECT id FROM pot.workspace))
     WITH CHECK (w IN (SELECT id FROM pot.workspace))',t);
 END LOOP;
END $$;
