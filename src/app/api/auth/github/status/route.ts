// GET /api/auth/github/status -> {configured}. Lets the login page show whether the GitHub button can work. No secrets.
import { connection } from "next/server";
import { githubConfig } from "@/src/lib/github";

export async function GET() {
  await connection(); // request-time only: the config file is read at runtime, not build time
  const cfg = githubConfig();
  return Response.json({ configured: Boolean(cfg && cfg.users.length > 0) });
}
