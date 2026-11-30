import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { fieldService } from '$lib/server/services/field';

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const entryId = parseUuid(event.params.entryId!, 'entryId');
  return fieldService.removeHistory(user, id, entryId);
});