import { adminBody, adminGuard, adminJson, adminText } from "@/lib/platform/adminRoute";
import { filePools, forgetPoolsCache } from "@/lib/trackedPools";
import { chPools, isSolanaAddress, removePool, savePool } from "@/lib/reserveStore";

export const dynamic = "force-dynamic";

// Pools the reserve always tracks, once they live in ClickHouse. Admin key.
//   GET    → the list
//   POST   {"address","note"?} → adds (or renames) a pool
//   DELETE {"address"} → removes it
export async function GET(req: Request) {
  const denied = adminGuard(req, "the pool list");
  if (denied) return denied;
  return adminJson({ pools: await chPools() });
}

export async function POST(req: Request) {
  const denied = adminGuard(req, "the pool list");
  if (denied) return denied;
  const input = await adminBody(req);
  const address = adminText(input.address, 60);
  if (!isSolanaAddress(address)) return adminJson({ error: "address must be a Solana pool address." }, 400);
  const note = adminText(input.note, 200);
  // Nothing imported yet: start from the built-in list, so adding one pool
  // doesn't drop the others.
  if (!(await chPools()).length) {
    for (const known of filePools()) if (known !== address) await savePool(known, "");
  }
  await savePool(address, note);
  forgetPoolsCache();
  return adminJson({ ok: true, pool: { address, note } });
}

export async function DELETE(req: Request) {
  const denied = adminGuard(req, "the pool list");
  if (denied) return denied;
  const removed = await removePool(adminText((await adminBody(req)).address, 60));
  forgetPoolsCache();
  return removed ? adminJson({ ok: true }) : adminJson({ error: "No such pool." }, 404);
}
