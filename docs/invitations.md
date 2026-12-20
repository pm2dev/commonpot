# Open a private Commonpot account

The operator invites the first person and each subsequent person the same way. There is no public enrollment, default password or special first-user privilege. Use only synthetic addresses and a local mail catcher during development.

## Local setup

1. [Start and migrate local PostgreSQL](../README.md#local-postgresql). Start a local SMTP catcher such as Mailpit with SMTP on loopback port 1025. Keep its inbox private.
2. Put `BETTER_AUTH_URL=http://localhost:3000` and a unique `BETTER_AUTH_SECRET` in ignored `.env.local`. Generate the secret with `openssl rand -hex 32`. Keep it stable across restarts. Never copy the administrator, migration or SMTP credentials into that file.
3. Start the app from the repository root.

```sh
( . ./.env.db && APP_PASSWORD="$APP_PASSWORD" DB_PORT="$DB_PORT" npm run dev )
```

4. In a separate terminal, submit the first invitation. The operator command runs with the schema owner's credentials in a private process. It accepts a single plain email address.

```sh
INVITE_EMAIL=alice@example.test MAIL_FROM=invites@example.test SMTP_URL=smtp://127.0.0.1:1025 \
  node --env-file=.env.db --env-file=.env.local db/invite.mjs
```

5. Open the invitation in the catcher. Visit the exact origin in the email, choose **Accept invitation**, then enter the invited address, the code and a password of 12–128 characters. Sign in after confirmation. Open `/plan` and use **Sign out** to end the session.

## Invitations and sessions

Only the digest of the random code is stored. Redeeming it proves access to the invited mailbox. Codes expire after 24 hours. Reissuing an invitation replaces the previous code even if mail delivery fails. Retry after fixing delivery. Inviting an existing email cannot reset its password. Keep mail, codes and credentials out of logs and tickets.

Registration consumes the code, creates the verified Better Auth identity and password credential, and provisions one private workspace in a single transaction. New workspaces start in UTC. Invitations never grant access to the operator's workspace. Sessions expire after seven days from sign-in, even with activity. Sign-out invalidates the server session. Better Auth limits sign-in attempts in process. Registration allows 12 well-formed attempts per address and 120 total per minute per process. Revisit shared rate limiting before running multiple replicas.

## Railway

Before deploying this change, check that any existing workspace owners have corresponding identities. The foreign key migration stops on unmatched owners. Investigate and reconcile them before retrying. Apply the identity and ownership migrations using the [private migration job](railway.md). Configure the web service with its own environment-specific BETTER_AUTH_SECRET and BETTER_AUTH_URL (exact HTTPS origin without a trailing slash), plus its existing runtime database references. Keep all secrets server-side.

For each invitation run `npm run invite` as a private one-off command in the staged job image with its existing database references and MIGRATION_PASSWORD. Provide BETTER_AUTH_URL, INVITE_EMAIL, MAIL_FROM and SMTP_URL (use authenticated smtps:// with TLS outside loopback) privately for that run. Remove mail settings and recipient afterwards. Keep the normal migration command unchanged. No administrator password is required. Never give these operator credentials to the web app.

## Verification

Stop the local dev server and run `npm run test:db`. The endpoint suite starts Next.js on loopback port 3197 with disposable PostgreSQL and synthetic invitation fixtures. It checks rejection, redemption, rollback, separate owners, session expiry and revocation. It does not send mail. Confirm delivery with the local setup above before using an external provider.
