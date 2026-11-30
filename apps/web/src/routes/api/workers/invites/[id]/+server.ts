import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { workersService } from '$lib/server/services/workers';

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return workersService.revokeInvite(user, id);
});