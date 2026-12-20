import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import postgres from "postgres";
import { issueInvitation } from "./invitation.mjs";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { disposableDatabase } from "./disposable.mjs";

test("invitation and session endpoints", async (t) => {
  const { env, migrate } = disposableDatabase(t);
  migrate();
  const origin = "http://127.0.0.1:3197";
  if (await fetch(origin).catch(() => null)) assert.fail("Port 3197 already in use");
  const web = { ...env };
  delete web.MIGRATION_PASSWORD;
  delete web.POSTGRES_PASSWORD;
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev",
    "--hostname", "127.0.0.1", "--port", "3197"], {
    env: { ...web, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: randomBytes(32).toString("hex") },
    stdio: "inherit",
  });
  t.after(() => server.kill());
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) assert.fail("Test server exited");
    if (await fetch(origin + "/api/health").catch(() => null)) break;
    await delay(500);
  }
  const email = "alice@example.test";
  const password = "a long synthetic passphrase";
  const post = (path, data, cookie = "") => fetch(origin + "/api/auth/" + path, {
    method: "POST", headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  const register = (code, address = email) => post("sign-up/email", {
    email: address, password, code,
  });
  await t.test("registration requires an invitation", async () => {
    assert.equal((await register()).status, 403);
  });
  const fixture = postgres({
    host: "127.0.0.1", port: Number(env.DB_PORT), database: "commonpot",
    user: "pot_migrator", password: env.MIGRATION_PASSWORD, max: 1,
  });
  t.after(() => fixture.end());
  const invite = (address) => issueInvitation(fixture, address);
  await t.test("only the invited email can redeem a current code once", async () => {
    const expired = await invite(email);
    await fixture`update identity.invitation set "expiresAt" = now() - interval '1 hour'`;
    assert.equal((await register(expired)).status, 403);
    const code = await invite(email);
    assert.equal((await register(code, "bob@example.test")).status, 403);
    assert.equal((await register(code)).status, 201);
    assert.equal((await register(code)).status, 403);
  });
  async function login(address = email) {
    const response = await post("sign-in/email", { email: address, password });
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    return cookie;
  }
  const plan = (cookie = "") => fetch(origin + "/plan", {
    headers: { cookie }, redirect: "manual",
  });
  const alice = await login();
  await t.test("the plan requires a verified session with its own workspace", async () => {
    assert.equal((await plan()).status, 307);
    assert.equal((await plan(alice)).status, 200);
    const bob = "bob@example.test";
    assert.equal((await register(await invite(bob), bob)).status, 201);
    const second = await login(bob);
    const page = await plan(second);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(html.includes(bob) && !html.includes(email));
    assert.ok((await (await plan(alice)).text()).includes(email));
  });
  await t.test("sign-out revokes even a copied cookie", async () => {
    const cookie = await login();
    assert.equal((await post("sign-out", {}, cookie)).status, 200);
    assert.equal((await plan(cookie)).status, 307);
  });
  await t.test("expired sessions cannot open the plan", async () => {
    await fixture`update identity.session set "expiresAt" = now() + interval '3 seconds'`;
    assert.equal((await plan(alice)).status, 200);
    await delay(3100);
    assert.equal((await plan(alice)).status, 307);
  });

  await t.test("a rejected password does not consume the code", async () => {
    const address = "retry@example.test";
    const code = await invite(address);
    const rejected = await post("sign-up/email", { email: address, code, password: "short" });
    assert.equal(rejected.status, 400);
    assert.equal((await register(code, address)).status, 201);
  });
  await t.test("repeated registration attempts are throttled", async () => {
    let status;
    for (let i = 0; i < 13; i++) {
      status = (await register("0".repeat(64))).status;
      if (status === 429) break;
      assert.equal(status, 403);
    }
    assert.equal(status, 429);
  });
});
