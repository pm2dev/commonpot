import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/postgres-js";
import { connect } from "../db/connection.mjs";
import * as schema from "../db/schema";

const open = () => drizzle(connect("pot_app", process.env.APP_PASSWORD));
let database: ReturnType<typeof open>;
export function db() {
  return database ??= open();
}

export function identity(connection: Pick<ReturnType<typeof open>, "select" | "insert" | "update" | "delete"> = db()) {
  const baseURL = process.env.BETTER_AUTH_URL;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!baseURL || !secret || secret.length < 32) throw new Error("Missing auth configuration");
  return betterAuth({
    baseURL, secret,
    disabledPaths: ["/sign-up/email"],
    database: drizzleAdapter(connection, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true, requireEmailVerification: true, autoSignIn: false, minPasswordLength: 12,
    },
    session: { expiresIn: 7 * 86400, disableSessionRefresh: true },
    logger: { disabled: true },
    rateLimit: { enabled: true },
  });
}

// Only expose the two session operations. Enrollment has its own transaction.
export async function sessionRequest(request: Request) {
  if (request.headers.get("origin") !== process.env.BETTER_AUTH_URL)
    return new Response(null, { status: 403 });
  return identity().handler(request);
}
