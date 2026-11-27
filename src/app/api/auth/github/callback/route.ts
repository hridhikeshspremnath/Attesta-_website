// GET /api/auth/github/callback?code&state -> checks state, asks GitHub who this is, and signs in
// only if that login is on the allow-list.
import { timingSafeEqual } from "node:crypto";
import { COOKIE, SESSION_MS, issueSession } from "@/src/lib/auth";
import { safeNext } from "@/src/lib/auth-core.mjs";
import { callbackUrl, githubConfig, githubLogin, publicUrl } from "@/src/lib/github";

function cookieValue(request: Request, name: string): string {
  const m = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : "";
}

function fail(request: Request, error: string) {
  const headers = new Headers({ Location: publicUrl(request, `/login?error=${error}`) });
  return new Response(null, { status: 302, headers });
}

export async function GET(request: Request) {
  const cfg = githubConfig();
  if (!cfg) return fail(request, "github-unconfigured");
  const params = new URL(request.url).searchParams;
  const state = cookieValue(request, "attesta_oauth_state");
  const got = params.get("state") ?? "";
  const code = params.get("code");
  if (!code || !state || got.length !== state.length || !timingSafeEqual(Buffer.from(got), Buffer.from(state))) return fail(request, "github-state");

  let login: string;
  try {
    login = await githubLogin(cfg, code, callbackUrl(request));
  } catch {
    return fail(request, "github-failed");
  }
  if (!cfg.users.includes(login)) return fail(request, "github-denied");
  const token = issueSession(`github:${login}`);
  if (!token) return fail(request, "github-unconfigured");

  const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const headers = new Headers({ Location: publicUrl(request, safeNext(cookieValue(request, "attesta_oauth_next"))) });
  headers.append("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure ? "; Secure" : ""}`);
  for (const n of ["attesta_oauth_state", "attesta_oauth_next"]) headers.append("Set-Cookie", `${n}=; Path=/api/auth/github; Max-Age=0`);
  return new Response(null, { status: 302, headers });
}
