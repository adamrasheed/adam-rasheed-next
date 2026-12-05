"use client";

import { useState } from "react";

export default function SignUpForm() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setServerError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/mailchimp/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: data.get("firstName"),
          email: data.get("email"),
        }),
      });
      if (res.ok) {
        setSubmitted(true);
        return;
      }
      let message = "Something went wrong. Please try again.";
      try {
        const body = await res.json();
        if (typeof body?.error === "string") message = body.error;
      } catch {
        // non-JSON response — use fallback
      }
      setServerError(message);
    } catch {
      setServerError(
        "Network error. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="text-center py-8">
        <p className="text-xl font-medium mb-2">You&apos;re on the list!</p>
        <p className="text-sm opacity-60">
          I&apos;ll reach out when new pieces are available.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div>
        <label htmlFor="firstName">First Name</label>
        <input
          id="firstName"
          name="firstName"
          type="text"
          required
          autoComplete="given-name"
          className="border border-slate-400 focus:border-slate-400"
        />
      </div>

      <div>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="border border-slate-400 focus:border-slate-400"
        />
      </div>

      {serverError && (
        <p role="alert" className="text-xs text-red-500">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn primary mt-2 px-6 py-3 w-full text-center justify-center disabled:opacity-50"
      >
        {submitting ? "Subscribing…" : "Sign up"}
      </button>

      <p className="text-xs opacity-40 text-center">
        No spam. Unsubscribe any time.
      </p>
    </form>
  );
}
