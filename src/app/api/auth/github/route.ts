// GET /api/auth/github -> redirects to GitHub, with a random state kept in a short-lived cookie (CSRF guard).
import { randomBytes } from "node:crypto";
import { callbackUrl, githubConfig, publicUrl } from "@/src/lib/github";

export async function GET(request: Request) {
  const cfg = githubConfig();
  const url = new URL(request.url);
  if (!cfg) return new Response(null, { status: 302, headers: { Location: publicUrl(request, "/login?error=github-unconfigured") } });

  const state = randomBytes(16).toString("hex");
  const next = url.searchParams.get("next") ?? "/";
  const target = new URL("https://github.com/login/oauth/authorize");
  target.search = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: callbackUrl(request), state, scope: "read:user", allow_signup: "false" }).toString();
  // Lax, not Strict: GitHub's redirect back is a cross-site navigation and must carry this cookie.
  const cookie = (name: string, value: string) => `${name}=${encodeURIComponent(value)}; Path=/api/auth/github; HttpOnly; SameSite=Lax; Max-Age=600`;
  const headers = new Headers({ Location: target.toString() });
  headers.append("Set-Cookie", cookie("attesta_oauth_state", state));
  headers.append("Set-Cookie", cookie("attesta_oauth_next", next));
  return new Response(null, { status: 302, headers });
}
