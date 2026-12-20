import { createHash } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { db, identity } from "../../../../../lib/auth";
import { invitation, user, workspaces } from "../../../../../db/schema";

const denied = () => new Response(null, { status: 403 });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== process.env.BETTER_AUTH_URL ||
      !request.headers.get("content-type")?.startsWith("application/json")) return denied();
  const body = await request.json().catch(() => null);
  if (typeof body?.email !== "string" || typeof body.code !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.code) || typeof body.password !== "string") return denied();
  const email = body.email.trim().toLowerCase();
  const digest = createHash("sha256").update(body.code).digest("hex");
  try {
    return await db().transaction(async (tx) => {
      const [accepted] = await tx.delete(invitation).where(and(
        eq(invitation.email, email), eq(invitation.digest, digest),
        gt(invitation.expiresAt, sql`now()`),
      )).returning();
      if (!accepted) return denied();

      const result = await identity(tx).api.signUpEmail({
        body: { email, password: body.password, name: email.split("@")[0] },
      });
      // The single-use code was delivered only to this address.
      const [owner] = await tx.update(user).set({ emailVerified: true })
        .where(and(eq(user.id, result.user.id), eq(user.email, email))).returning({ id: user.id });
      if (!owner) return denied();
      await tx.execute(sql`select set_config('pot.user_id', ${owner.id}, true)`);
      await tx.insert(workspaces).values({ ownerId: owner.id, timezone: "UTC" });
      return new Response(null, { status: 201 });
    });
  } catch (error) {
    return new Response(null, { status: error instanceof APIError ? 400 : 503 });
  }
}
