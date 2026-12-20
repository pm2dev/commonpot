import { connect } from "../../../db/connection.mjs";

export const dynamic = "force-dynamic";

let client: ReturnType<typeof connect> | undefined;

export async function GET() {
  try {
    client ??= connect("pot_app", process.env.APP_PASSWORD);
    // Require the migrated schema and runtime grants without reading user rows.
    await client`select id from pot.account limit 0`;
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
