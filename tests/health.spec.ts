import { expect, test } from "@playwright/test";

test("readiness fails safely without a configured database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(503);
  expect(await response.json()).toEqual({ status: "unavailable" });
});
