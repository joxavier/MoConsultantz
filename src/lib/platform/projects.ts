// The projects that share Mo ID, Mo's accounts and sign-in service. Each
// account is global (one Mo ID per person); a membership row records which
// projects someone uses. Add a project here, then give it an API key in
// MO_PLATFORM_KEYS (see docs/PLATFORM.md) if it calls the platform API from
// its own servers.

export type ProjectKey = "mo" | "ank" | "blot" | "metaparlour";

export const PROJECTS: Record<ProjectKey, { name: string; hosts: string[]; emailFrom: string }> = {
  mo: { name: "Mo", hosts: ["modevz.ca", "www.modevz.ca", "modevz.com", "www.modevz.com", "localhost"], emailFrom: "Mo <bookings@modevz.ca>" },
  ank: { name: "Ank", hosts: ["ank.modevz.ca"], emailFrom: "Ank <bookings@modevz.ca>" },
  blot: { name: "Blot", hosts: ["blot.modevz.ca"], emailFrom: "Blot <bookings@modevz.ca>" },
  metaparlour: { name: "Metaparlour", hosts: ["metaparlour.io", "www.metaparlour.io"], emailFrom: "Metaparlour <bookings@modevz.ca>" },
};

export const isProject = (value: unknown): value is ProjectKey => typeof value === "string" && Object.prototype.hasOwnProperty.call(PROJECTS, value);

// The project a request's host belongs to; other *.modevz.ca hosts are Mo.
export function projectForHost(host: string | null | undefined): ProjectKey {
  const name = (host || "").split(":")[0].toLowerCase();
  for (const [key, project] of Object.entries(PROJECTS)) if (project.hosts.includes(name)) return key as ProjectKey;
  return "mo";
}

// Whether a project's sign-in page may name this domain in a wallet message:
// one of its hosts or a subdomain of one (limelight.metaparlour.io).
export function isProjectDomain(project: ProjectKey, domain: string) {
  const name = domain.toLowerCase();
  return PROJECTS[project].hosts.some((host) => host !== "localhost" && (name === host || name.endsWith(`.${host.replace(/^www\./, "")}`)));
}
