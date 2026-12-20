import { createHash, randomBytes } from "node:crypto";

export async function issueInvitation(sql, email) {
  const code = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(code).digest("hex");
  await sql`insert into identity.invitation (email, digest, "expiresAt")
    values (${email}, ${digest}, now() + interval '24 hours')
    on conflict (email) do update set digest = excluded.digest, "expiresAt" = excluded."expiresAt"`;
  return code;
}
