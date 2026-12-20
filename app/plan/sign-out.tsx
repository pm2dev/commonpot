"use client";

import { useState } from "react";

export function SignOut() {
  const [error, setError] = useState(false);
  async function leave() {
    const response = await fetch("/api/auth/sign-out", {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}",
    }).catch(() => null);
    if (response?.ok) window.location.replace("/sign-in");
    else setError(true);
  }
  return (
    <>
      <button onClick={leave} className="mt-6 min-h-12 rounded-full bg-[#163f34] px-6 font-semibold text-white">
        Sign out
      </button>
      {error && <p role="alert">Sign-out failed. Please try again.</p>}
    </>
  );
}
