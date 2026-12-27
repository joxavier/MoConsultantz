import { apiError, apiOk, authorize, publicAccount } from "@/lib/platform/api";
import { getAccount } from "@/lib/platform/identity";

export const dynamic = "force-dynamic";

// An account that has used the calling project. Others read as not found.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return apiError("Not found.", 404);
  const account = await getAccount(params.id.toLowerCase());
  if (!account || !account.projects.includes(auth.project)) return apiError("Not found.", 404);
  return apiOk({ account: publicAccount(account) });
}
