import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { unlockLedgerForSession } from '$lib/server/services/ledger-unlock';

export const POST = apiHandler(async (event) => {
  await requireUser(event);
  return unlockLedgerForSession();
});