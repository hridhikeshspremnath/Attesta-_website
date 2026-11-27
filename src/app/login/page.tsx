"use client";

// src/app/login/page.tsx — sign in. Rendered without the dashboard shell (see DashboardLayout).
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

const GITHUB_ERRORS: Record<string, string> = {
  "github-unconfigured": "GitHub sign-in is not configured on this server",
  "github-state": "GitHub sign-in expired or was tampered with. Try again.",
  "github-failed": "GitHub did not confirm your identity. Try again.",
  "github-denied": "This GitHub account is not allowed to use this dashboard",
};

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useSearchParams();
  const next = query.get("next") ?? "";
  const redirectError = query.get("error");
  const shownError = error || (redirectError ? GITHUB_ERRORS[redirectError] ?? "Sign-in failed" : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
      });
      if (res.ok) {
        const next = new URLSearchParams(window.location.search).get("next") ?? "/";
        // Same-site relative paths only; anything else would be an open redirect.
        window.location.assign(next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/");
        return;
      }
      setError((await res.json().catch(() => ({}))).error ?? `Sign-in failed (HTTP ${res.status})`);
    } catch {
      setError("Could not reach the server");
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6" aria-labelledby="login-title">
        <div className="relative mx-auto h-[46px] w-[188px] overflow-hidden">
          <Image src="/logo.png" alt="Attesta" fill sizes="188px" priority className="object-contain mix-blend-screen brightness-150 grayscale" />
        </div>
        <h1 id="login-title" className="text-center text-base font-semibold text-fg">Sign in</h1>
        <div>
          <label htmlFor="username" className="field-label">Username</label>
          <input id="username" name="username" autoComplete="username" required autoFocus className="field" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        {shownError && <p role="alert" className="text-xs text-crit">{shownError}</p>}
        <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? "Signing in…" : "Sign in"}</button>
        <a href={`/api/auth/github${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn w-full text-center">Sign in with GitHub</a>
      </form>
    </main>
  );
}
