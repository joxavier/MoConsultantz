import { isClickHouseConfigured } from "@/lib/clickhouse";
import type { MoSession } from "@/lib/moAuth";
import { addMembership, ensureAccount, getAccount, linkIdentity, logAuthEvent, type Identity } from "@/lib/platform/identity";
import type { ProjectKey } from "@/lib/platform/projects";

// Called after an email or wallet has been proven (code or signature): gives
// back the Mo ID account id for the session. Adds the identity to the
// session's account when there is one; otherwise finds or creates the
// account that identity belongs to. Joins the project if it's new to them.
//
// Without ClickHouse it returns the session's account id unchanged (none).
// Never throws: sign-in still works if ClickHouse is briefly unavailable.
export async function accountForSignIn(
  current: MoSession | null,
  identity: Identity,
  project: ProjectKey,
  context: { ip?: string; event: "email_verified" | "wallet_verified"; name?: string },
): Promise<string | undefined> {
  if (!isClickHouseConfigured()) return current?.a;
  try {
    let accountId = current?.a;
    if (accountId && (await getAccount(accountId))) {
      // Owned by a different account: keep the session's account, don't move it.
      await linkIdentity(accountId, identity);
      const account = await getAccount(accountId);
      if (account && !account.projects.includes(project)) await addMembership(accountId, project);
    } else {
      accountId = (await ensureAccount(identity, { project, name: context.name })).account.id;
    }
    await logAuthEvent({ project, event: context.event, identity, accountId, ip: context.ip });
    return accountId;
  } catch (error: any) {
    console.error("[mo-id] account lookup failed:", error?.message || error);
    return current?.a;
  }
}

