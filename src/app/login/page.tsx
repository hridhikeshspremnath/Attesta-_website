"use client";

// src/app/login/page.tsx — sign in. Rendered without the dashboard shell (see DashboardLayout).
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

function GithubMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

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
  const [github, setGithub] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/auth/github/status")
      .then((r) => r.json())
      .then((d) => setGithub(Boolean(d.configured)))
      .catch(() => setGithub(false));
  }, []);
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
        {github === null ? null : github ? (
          <a href={`/api/auth/github${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn w-full gap-2" style={{ background: "#f0f3f6", color: "#0d1117", borderColor: "#f0f3f6" }}>
            <GithubMark /> Sign in with GitHub
          </a>
        ) : (
          <p className="text-center text-2xs text-muted">GitHub sign-in is not set up on this server yet. Use your username and password.</p>
        )}
      </form>
    </main>
  );
}
