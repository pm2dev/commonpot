import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { connect } from "./connection.mjs";

async function invite() {
  const { INVITE_EMAIL, SMTP_URL, MAIL_FROM, BETTER_AUTH_URL, MIGRATION_PASSWORD } = process.env;
  const email = INVITE_EMAIL?.trim().toLowerCase();
  // Use a single bare mailbox, never a display name or recipient list.
  if (!email || !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ||
      !SMTP_URL || !MAIL_FROM || !BETTER_AUTH_URL) throw new Error();
  const origin = new URL(BETTER_AUTH_URL);
  if (origin.origin !== BETTER_AUTH_URL ||
      (origin.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(origin.hostname))) {
    throw new Error();
  }
  const smtp = new URL(SMTP_URL);
  if (!["localhost", "127.0.0.1"].includes(smtp.hostname) && smtp.protocol !== "smtps:") {
    throw new Error();
  }
  const code = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(code).digest("hex");
  const sql = connect("pot_migrator", MIGRATION_PASSWORD);
  try {
    await sql`insert into identity.invitation (email, digest, "expiresAt")
      values (${email}, ${digest}, now() + interval '24 hours')
      on conflict (email) do update set digest = excluded.digest, "expiresAt" = excluded."expiresAt"`;
    await nodemailer.createTransport(SMTP_URL).sendMail({
      from: MAIL_FROM, to: email, subject: "Your Commonpot invitation",
      text: `Visit ${origin.origin}/sign-in and choose Accept invitation. Enter this email address and paste this code within 24 hours. Keep it private.\n\n${code}`,
    });
  } finally {
    await sql.end();
  }
}

try {
  await invite();
  console.log("Invitation submitted to the mail server.");
} catch {
  console.error("Invitation failed. Check the address, database, origin and mail settings before retrying.");
  process.exitCode = 1;
}
