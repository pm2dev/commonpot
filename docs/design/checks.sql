-- Synthetic data only. Requires a fresh model.sql and permission to create a test role.
BEGIN;
SET LOCAL search_path = pot, public;
CREATE ROLE pot_test NOLOGIN;
GRANT USAGE ON SCHEMA pot TO pot_test;
GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA pot TO pot_test;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA pot TO pot_test;
INSERT INTO workspace(id,owner_id,timezone) VALUES
 ('00000000-0000-0000-0000-000000000001','alice','America/Chicago'),
 ('00000000-0000-0000-0000-000000000002','bob','America/Chicago');
SET LOCAL ROLE pot_test;
DO $$
DECLARE a uuid; b uuid; p bigint; bank bigint; card bigint; rent bigint; food bigint;
        bill bigint; s bigint; tx bigint; batch bigint; other bigint;
BEGIN
 IF EXISTS(SELECT FROM workspace) THEN RAISE EXCEPTION 'missing context'; END IF;
 PERFORM set_config('pot.user_id','bob',true);
 SELECT id INTO STRICT b FROM workspace;
 INSERT INTO account(w,name,kind,opening_cents,opened_on)
 VALUES (b,'Private','checking',0,'2026-01-01') RETURNING id INTO other;
 PERFORM set_config('pot.user_id','alice',true);
 SELECT id INTO STRICT a FROM workspace;
 IF EXISTS(SELECT FROM account) THEN RAISE EXCEPTION 'account leak'; END IF;
 BEGIN
   INSERT INTO bucket(w,name,kind) VALUES (b,'Wrong','goal');
   RAISE EXCEPTION 'write leak';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
   INSERT INTO import_batch(w,account_id,request_id,mapping) VALUES(a,other,gen_random_uuid(),'{}');
   RAISE EXCEPTION 'cross-workspace link';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 INSERT INTO account(w,name,kind,opening_cents,opened_on)
 VALUES(a,'Checking','checking',250000,'2026-01-01') RETURNING id INTO bank;
 INSERT INTO account(w,name,kind,opening_cents,opened_on)
 VALUES(a,'Card','card',-10000,'2026-01-01') RETURNING id INTO card;
 INSERT INTO schedule(w,name,kind,first_on,recurrence)
 VALUES(a,'Rent','bill','2026-02-01','{"unit":"month","every":1}') RETURNING id INTO s;
 INSERT INTO occurrence(w,schedule_id,original_on,due_on,confirmed)
 VALUES(a,s,'2026-02-01','2026-02-01',160000) RETURNING id INTO bill;
 INSERT INTO bucket(w,name,kind,occurrence_id) VALUES(a,'Rent','bill',bill) RETURNING id INTO rent;
 INSERT INTO bucket(w,name,kind) VALUES(a,'Food','everyday') RETURNING id INTO food;
 INSERT INTO period(w,payday,next_payday,state) VALUES(a,'2026-01-01','2026-01-15','closed') RETURNING id INTO p;
 INSERT INTO allocation(w,period_id,bucket_id,reason,delta,request_id) VALUES(a,p,rent,'initial',80000,gen_random_uuid());
 INSERT INTO period(w,payday,next_payday,state) VALUES(a,'2026-01-15','2026-01-29','active') RETURNING id INTO p;
 INSERT INTO allocation(w,period_id,bucket_id,reason,delta,request_id) VALUES
 (a,p,rent,'initial',80000,gen_random_uuid()),(a,p,food,'initial',47500,gen_random_uuid());
 UPDATE period SET opening_unassigned=20000 WHERE id=p;
 INSERT INTO entry(w,period_id,kind,cents,effective_on,description,request_id)
 VALUES(a,p,'income',250000,'2026-01-15','Paycheck',gen_random_uuid());
 IF (SELECT cents FROM to_assign WHERE id=p) IS DISTINCT FROM 142500 THEN RAISE EXCEPTION 'opening or retained rent'; END IF;
 INSERT INTO card_statement VALUES(a,card,'2026-01-10','2026-02-01',10000,2500);
 IF (SELECT cents FROM available WHERE id=rent) IS DISTINCT FROM 160000 THEN RAISE EXCEPTION 'rent funding'; END IF;
 IF EXISTS(SELECT FROM posting) THEN RAISE EXCEPTION 'reserve moved cash'; END IF;
 INSERT INTO entry(w,account_id,bucket_id,period_id,kind,cents,effective_on,description,request_id)
 VALUES(a,bank,food,p,'expense',20500,'2026-01-18','Food',gen_random_uuid());
 INSERT INTO entry(w,account_id,bucket_id,occurrence_id,period_id,kind,cents,effective_on,description,request_id)
 VALUES(a,bank,rent,bill,p,'expense',160000,'2026-01-19','Rent',gen_random_uuid()) RETURNING id INTO tx;
 INSERT INTO import_batch(w,account_id,request_id,mapping) VALUES(a,bank,gen_random_uuid(),'{}') RETURNING id INTO batch;
 INSERT INTO import_row VALUES(a,batch,1,'sample',tx,'match');
 UPDATE entry SET cleared_on='2026-01-20' WHERE id=tx;
 IF (SELECT cents FROM available WHERE id=rent) IS DISTINCT FROM 0 OR
    (SELECT count(*) FROM posting) <> 2 THEN RAISE EXCEPTION 'matched rent'; END IF;
 IF (SELECT floor(sum(cents)/10) FROM available WHERE kind='everyday') IS DISTINCT FROM 2700 THEN RAISE EXCEPTION 'allowance'; END IF;
 INSERT INTO entry(w,account_id,to_account,kind,cents,effective_on,description,request_id)
 VALUES(a,bank,card,'transfer',10000,'2026-01-20','Card payment',gen_random_uuid());
 IF (SELECT sum(delta) FROM posting) IS DISTINCT FROM -180500 OR
    (SELECT sum(delta) FROM posting WHERE account_id=card) IS DISTINCT FROM 10000 THEN RAISE EXCEPTION 'transfer'; END IF;
 PERFORM set_config('pot.user_id','bob',true);
 IF EXISTS(SELECT FROM to_assign) OR EXISTS(SELECT FROM card_statement) OR EXISTS(SELECT FROM available) OR EXISTS(SELECT FROM posting) OR EXISTS(SELECT FROM import_row)
 THEN RAISE EXCEPTION 'view or import leak'; END IF;
END $$;
ROLLBACK;
