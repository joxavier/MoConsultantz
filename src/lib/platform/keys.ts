import { timingSafeEqual } from "crypto";
import { isProject, type ProjectKey } from "@/lib/platform/projects";

// Keys for the platform API.
//   MO_PLATFORM_ADMIN_KEY  one long random value: migrations and imports.
//   MO_PLATFORM_KEYS       one key per project calling from its own servers:
//                          "metaparlour:<key>,blot:<key>"
// Keys travel as "Authorization: Bearer <key>".

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const bearer = (req: Request) => req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";

export function isAdmin(req: Request) {
  const key = process.env.MO_PLATFORM_ADMIN_KEY || "";
  return key.length >= 24 && same(bearer(req), key);
}

function projectKeys(): [ProjectKey, string][] {
  const keys: [ProjectKey, string][] = [];
  for (const entry of (process.env.MO_PLATFORM_KEYS || "").split(",")) {
    const at = entry.indexOf(":");
    const project = entry.slice(0, at).trim();
    const key = entry.slice(at + 1).trim();
    if (at > 0 && isProject(project) && key.length >= 24) keys.push([project, key]);
  }
  return keys;
}

// A project's own key (signs the payment callbacks sent to it).
export const keyForProject = (project: ProjectKey) => projectKeys().find(([name]) => name === project)?.[1] ?? null;

// Where a project wants payment updates: MO_PLATFORM_WEBHOOKS
// "metaparlour:https://metaparlour.io/api/mo/payments,…" (https only).
export function webhookForProject(project: ProjectKey) {
  for (const entry of (process.env.MO_PLATFORM_WEBHOOKS || "").split(",")) {
    const at = entry.indexOf(":");
    if (entry.slice(0, at).trim() === project) {
      const url = entry.slice(at + 1).trim();
      if (url.startsWith("https://")) return url;
    }
  }
  return null;
}

// The project whose key the request carries, or null.
export function projectFromKey(req: Request): ProjectKey | null {
  const given = bearer(req);
  if (!given) return null;
  return projectKeys().find(([, key]) => same(given, key))?.[0] ?? null;
}
