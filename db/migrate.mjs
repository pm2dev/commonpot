import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

if (!process.env.MIGRATION_PASSWORD) {
  throw new Error("Missing MIGRATION_PASSWORD. See Local PostgreSQL in README.md.");
}

const client = postgres({
  host: "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 55432),
  database: "commonpot",
  user: "pot_migrator",
  password: process.env.MIGRATION_PASSWORD,
  max: 1,
});

try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
} finally {
  await client.end();
}
