import { sql } from "drizzle-orm";
import { boolean, timestamp, bigint, date, pgPolicy, pgSchema, primaryKey, text, uuid } from "drizzle-orm/pg-core";

export const pot = pgSchema("pot");

export const workspaces = pot.table("workspace", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: text("owner_id").notNull().unique().references(() => user.id),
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

export const auth = pgSchema("identity");
const auditDates = () => ({
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export const invitation = auth.table("invitation", {
  email: text().primaryKey(),
  digest: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export const user = auth.table("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().unique().notNull(),
  emailVerified: boolean().default(false).notNull(),
  image: text(),
  ...auditDates(),
});

const userId = () => text().notNull().references(() => user.id, { onDelete: "cascade" });

export const session = auth.table("session", {
  id: text().primaryKey(),
  userId: userId(),
  token: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ipAddress: text(),
  userAgent: text(),
  ...auditDates(),
});

export const account = auth.table("account", {
  id: text().primaryKey(),
  userId: userId(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  password: text(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  ...auditDates(),
});

export const verification = auth.table("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ...auditDates(),
});
