import { sql } from "drizzle-orm";
import { bigint, date, pgPolicy, pgSchema, primaryKey, text, uuid } from "drizzle-orm/pg-core";

export const pot = pgSchema("pot");

export const workspaces = pot.table("workspace", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().unique(),
  timezone: text("timezone").notNull(),
}, () => [
  pgPolicy("owner_only", {
    using: sql`owner_id = nullif(current_setting('pot.user_id', true), '')`,
  }),
]);

export const accounts = pot.table("account", {
  id: uuid("id").defaultRandom().notNull(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  name: text("name").notNull(),
  openingCents: bigint("opening_cents", { mode: "bigint" }).notNull(),
  openedOn: date("opened_on", { mode: "string" }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.workspaceId, table.id] }),
  pgPolicy("workspace_only", {
    using: sql`workspace_id in (select id from pot.workspace)`,
  }),
]);
