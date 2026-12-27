import { NextResponse } from "next/server";
import { isAuthConfigured, rateLimited } from "@/lib/moAuth";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { projectFromKey } from "@/lib/platform/keys";
import type { Account } from "@/lib/platform/identity";
import type { ProjectKey } from "@/lib/platform/projects";

// Shared plumbing for /api/platform/v1: the Mo ID service other projects
// (Metaparlour, Blot) call from their own servers. See docs/PLATFORM.md.

const NO_STORE = { "Cache-Control": "no-store" };

export const apiError = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });
export const apiOk = (body: object) => NextResponse.json(body, { headers: NO_STORE });

// The calling project, or an error response.
export function authorize(req: Request): { project: ProjectKey } | { response: NextResponse } {
  const project = projectFromKey(req);
  if (!project) return { response: apiError("Missing or unknown project key.", 401) };
  if (!isAuthConfigured() || !isClickHouseConfigured()) return { response: apiError("Mo ID accounts aren't set up yet.", 503) };
  // Generous: a project's server makes these calls on its visitors' behalf.
  if (rateLimited(`platform:${project}`, 600, 60)) return { response: apiError("Too many requests.", 429) };
  return { project };
}

export const readBody = async (req: Request): Promise<Record<string, unknown>> => {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
};

export const str = (value: unknown, max = 400) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// What a project sees of an account: its id, contact, identities and projects.
export const publicAccount = (account: Account) => ({
  id: account.id,
  name: account.name,
  email: account.email || null,
  identities: account.identities,
  projects: account.projects,
  createdAt: account.createdAt,
});
