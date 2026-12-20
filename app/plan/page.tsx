import { SignOut } from "./sign-out";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { identity, db } from "../../lib/auth";
import { workspaces } from "../../db/schema";

export const dynamic = "force-dynamic";

export default async function Plan() {
  const session = await identity().api.getSession({ headers: await headers() });
  if (!session?.user.emailVerified) redirect("/sign-in");
  const owner = session.user.id;
  const workspace = await db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('pot.user_id', ${owner}, true)`);
    const [row] = await tx.select({ id: workspaces.id }).from(workspaces)
      .where(eq(workspaces.ownerId, owner));
    return row;
  });
  if (!workspace) redirect("/sign-in");
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <p className="font-semibold">Commonpot</p>
      <h1 className="my-5 font-serif text-4xl">Your private workspace</h1>
      <p className="break-all">Signed in as {session.user.email}</p>
      <SignOut />
    </main>
  );
}
