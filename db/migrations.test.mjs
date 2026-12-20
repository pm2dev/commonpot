import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import postgres from "postgres";

test("a second migration preserves exact cents and the workspace date", async (t) => {
  const project = "commonpot-test-" + randomUUID();
  const env = {
    ...process.env,
    DB_PORT: "0",
    // Local migrations must ignore inherited remote connection settings.
    DB_HOST: "unreachable.invalid",
    DB_NAME: "wrong_database",
    RAILWAY_ENVIRONMENT_NAME: "",
    POSTGRES_PASSWORD: randomBytes(24).toString("hex"),
    MIGRATION_PASSWORD: randomBytes(24).toString("hex"),
    APP_PASSWORD: randomBytes(24).toString("hex"),
  };
  const compose = (...args) => execFileSync("docker", [
    "compose", "-p", project, "-f", "compose.yaml", ...args,
  ], { env, encoding: "utf8" });
  let sql;
  t.after(async () => {
    try {
      await sql?.end();
    } finally {
      compose("down", "--volumes");
    }
  });
  compose("up", "-d", "--wait", "--wait-timeout", "60");
  await t.test("a bootstrap retry fails without logging plaintext passwords", () => {
    assert.throws(() => compose("exec", "-T", "db", "sh",
      "/docker-entrypoint-initdb.d/01-roles.sh"), /role "pot_migrator" already exists/);
    const logs = compose("logs", "db");
    assert.match(logs, /role "pot_migrator" already exists/);
    for (const password of [env.MIGRATION_PASSWORD, env.APP_PASSWORD]) {
      assert.equal(logs.includes(password), false, "plaintext password in server logs");
    }
  });
  env.DB_PORT = compose("port", "db", "5432").trim().split(":").pop();
  const migrate = () => execFileSync(process.execPath, ["db/migrate.mjs"], { env });
  migrate();

  sql = postgres({
    host: "127.0.0.1", port: Number(env.DB_PORT), database: "commonpot",
    user: "pot_app", password: env.APP_PASSWORD, max: 1,
  });

  const [version] = await sql`show server_version_num`;
  assert.equal(version.server_version_num, "180007");

  const asOwner = (user, run) => sql.begin(async (tx) => {
    await tx`select set_config('pot.user_id', ${user}, true)`;
    return run(tx);
  });
  const workspace = await asOwner("alice", async (tx) => {
    const [workspace] = await tx`
      insert into pot.workspace (owner_id, timezone) values ('alice', 'America/Chicago') returning id
    `;
    await tx`
      insert into pot.account (workspace_id, name, opening_cents, opened_on)
      select id, 'Synthetic', 9007199254740993,
             (timestamptz '2026-01-01 02:00:00+00' at time zone timezone)::date
      from pot.workspace where id = ${workspace.id}
    `;
    return workspace;
  });
  migrate();
  const rows = await asOwner("alice", (tx) => tx`
    select opening_cents::text as cents, to_char(opened_on, 'YYYY-MM-DD') as day
    from pot.account
  `);
  assert.deepEqual([...rows], [{ cents: "9007199254740993", day: "2025-12-31" }]);

  await t.test("the reused connection hides other workspaces", async () => {
    assert.equal((await sql`select * from pot.account`).length, 0);
    await asOwner("bob", async (tx) => {
      assert.equal((await tx`select * from pot.workspace`).length, 0);
      assert.equal((await tx`select * from pot.account`).length, 0);
    });
    await assert.rejects(asOwner("bob", (tx) => tx`
      insert into pot.account (workspace_id, name, opening_cents, opened_on)
      values (${workspace.id}, 'Cross-workspace', 0, current_date)
    `), { code: "42501" });
  });

  await t.test("the application can edit data but cannot manage the schema", async () => {
    const [account] = await asOwner("alice", (tx) => tx`
      update pot.account set opening_cents = -105 returning opening_cents::text as cents
    `);
    assert.equal(account.cents, "-105");
    const [table] = await sql`
      select tableowner from pg_tables where schemaname = 'pot' and tablename = 'account'
    `;
    assert.equal(table.tableowner, "pot_migrator");
    const denied = { code: "42501" };
    await assert.rejects(sql`create table pot.forbidden (id int)`, denied);
    await assert.rejects(sql`alter table pot.account add column forbidden int`, denied);
    await assert.rejects(sql`select * from drizzle.__drizzle_migrations`, denied);
  });
});
