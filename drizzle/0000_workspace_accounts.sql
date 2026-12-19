CREATE SCHEMA "pot";
--> statement-breakpoint
CREATE TABLE "pot"."account" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"opening_cents" bigint NOT NULL,
	"opened_on" date NOT NULL,
	CONSTRAINT "account_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "pot"."account" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pot"."workspace" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"timezone" text NOT NULL,
	CONSTRAINT "workspace_owner_id_unique" UNIQUE("owner_id")
);
--> statement-breakpoint
ALTER TABLE "pot"."workspace" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pot"."account" ADD CONSTRAINT "account_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "pot"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "workspace_only" ON "pot"."account" AS PERMISSIVE FOR ALL TO public USING (workspace_id in (select id from pot.workspace));--> statement-breakpoint
CREATE POLICY "owner_only" ON "pot"."workspace" AS PERMISSIVE FOR ALL TO public USING (owner_id = nullif(current_setting('pot.user_id', true), ''));
--> statement-breakpoint
GRANT USAGE ON SCHEMA pot TO pot_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON pot.workspace, pot.account TO pot_app;
