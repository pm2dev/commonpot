"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

const field = "mt-2 block min-h-12 w-full rounded-xl border border-[#829e91] bg-white px-3 font-normal";
export default function SignIn() {
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(joining ? "/api/auth/sign-up/email" : "/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      if (response.status === 429) setMessage("Too many attempts. Wait a minute and try again.");
      else if (response.status >= 500) setMessage("Commonpot is unavailable. Please try again later.");
      else if (!response.ok) setMessage(joining
        ? "Check your email address and invitation code. Codes expire after 24 hours."
        : "Check your email address and password.");
      else if (joining) {
        form.reset();
        setJoining(false);
        setMessage("Your email is verified. Sign in to open your workspace.");
      } else window.location.replace("/plan");
    } catch {
      setMessage("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-10 sm:py-16">
      <Link href="/" className="inline-flex min-h-12 items-center text-xl font-bold">Commonpot</Link>
      <h1 className="mt-6 font-serif text-4xl">{joining ? "Accept invitation" : "Sign in"}</h1>
      <p className="mt-2 text-[#486258]">{joining
        ? "Use the address and code from your invitation email."
        : "Open your private paycheck plan."}</p>
      <form method="post" key={String(joining)} onSubmit={submit} className="mt-7 grid gap-5 font-medium">
        <label>Email address
          <input className={field} type="email" name="email" autoComplete="username" required />
        </label>
        {joining && <label>Invitation code
          <input className={field} name="code" autoComplete="one-time-code" autoCapitalize="none"
            spellCheck={false} maxLength={64} required />
        </label>}
        <label>Password{joining && " (at least 12 characters)"}
          <input className={field} type="password" name="password" minLength={joining ? 12 : 1}
            maxLength={128} autoComplete={joining ? "new-password" : "current-password"} required />
        </label>
        <button disabled={busy} className="min-h-12 rounded-full bg-[#163f34] px-5 text-white disabled:opacity-60">
          {busy ? "Please wait…" : joining ? "Create account" : "Sign in"}
        </button>
      </form>
      <p role="status" className="mt-4">{message}</p>
      <button disabled={busy} className="min-h-12 font-semibold underline underline-offset-4"
        onClick={() => { setJoining(!joining); setMessage(""); }}>
        {joining ? "Back to sign in" : "Accept invitation"}
      </button>
    </main>
  );
}
