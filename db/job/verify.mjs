import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { connect } from "../connection.mjs";

if (process.env.RAILWAY_ENVIRONMENT_NAME !== "development") {
  throw new Error("Synthetic checks are development only");
}
const sql = connect("pot_app", process.env.APP_PASSWORD);
const owner = randomUUID();
const rollback = new Error("Roll back synthetic records");

try {
  await assert.rejects(sql.begin(async (tx) => {
    await tx`select set_config('pot.user_id', ${owner}, true)`;
    await tx`insert into identity."user" (id, name, email)
      values (${owner}, 'Synthetic', ${owner + "@example.test"})`;
    const [workspace] = await tx`
      insert into pot.workspace (owner_id, timezone)
      values (${owner}, 'America/Chicago') returning id
    `;
    await tx`
      insert into pot.account (workspace_id, name, opening_cents, opened_on)
      values (${workspace.id}, 'Synthetic', 12345, '2026-01-01')
    `;
    const accounts = await tx`select opening_cents::text from pot.account`;
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0].opening_cents, "12345");
    await tx`select set_config('pot.user_id', ${randomUUID()}, true)`;
    assert.equal((await tx`select id from pot.account limit 1`).length, 0);
    throw rollback;
  }), (error) => error === rollback);

  await sql.begin(async (tx) => {
    await tx`select set_config('pot.user_id', ${owner}, true)`;
    assert.equal((await tx`select id from pot.workspace`).length, 0);
  });
  console.log("Synthetic write, isolation and rollback verified");
} finally {
  await sql.end();
}
