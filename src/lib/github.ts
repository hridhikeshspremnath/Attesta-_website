// "Sign in with GitHub" (OAuth web flow). Config is one JSON file, mounted read-only:
// {"client_id": "...", "client_secret": "...", "users": ["github-login", ...]}
// Only logins in `users` get a session (empty list = nobody), so a GitHub account alone proves nothing.
import { readFileSync } from "node:fs";

export type GithubConfig = { clientId: string; clientSecret: string; users: string[] };

export function githubConfig(): GithubConfig | null {
  try {
    const c = JSON.parse(readFileSync(process.env.ATTESTA_GITHUB_FILE ?? "", "utf8"));
    if (typeof c.client_id !== "string" || typeof c.client_secret !== "string" || !c.client_id || !c.client_secret) return null;
    const users = Array.isArray(c.users) ? c.users.filter((u: unknown): u is string => typeof u === "string").map((u: string) => u.toLowerCase()) : [];
    return { clientId: c.client_id, clientSecret: c.client_secret, users };
  } catch {
    return null;
  }
}

/** An absolute URL on this site. ATTESTA_PUBLIC_URL wins; else the Host the browser used (request.url says 0.0.0.0 in Docker). */
export function publicUrl(request: Request, path: string): string {
  const base = process.env.ATTESTA_PUBLIC_URL ?? `${request.headers.get("x-forwarded-proto") ?? "http"}://${request.headers.get("host")}`;
  return `${base.replace(/\/$/, "")}${path}`;
}

/** Where GitHub sends the browser back. */
export const callbackUrl = (request: Request) => publicUrl(request, "/api/auth/github/callback");

/** Trade the one-time code for the GitHub login it belongs to. Throws on any failure. */
export async function githubLogin(cfg: GithubConfig, code: string, redirectUri: string): Promise<string> {
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: cfg.clientId, client_secret: cfg.clientSecret, code, redirect_uri: redirectUri }),
    signal: AbortSignal.timeout(10_000),
  });
  const token = (await tokenRes.json()).access_token;
  if (typeof token !== "string") throw new Error("GitHub refused the code");
  const userRes = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "attesta-dashboard" },
    signal: AbortSignal.timeout(10_000),
  });
  const login = (await userRes.json()).login;
  if (typeof login !== "string") throw new Error("GitHub returned no login");
  return login.toLowerCase();
}
