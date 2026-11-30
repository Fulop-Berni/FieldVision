import { apiHandler } from '$lib/server/http/handle';
import { requireJwt } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { notificationsService } from '$lib/server/services/notifications';

export const PATCH = apiHandler(async (event) => {
  const user = requireJwt(event.request);
  const id = parseUuid(event.params.id!);
  return notificationsService.markRead(user.sub, id);
});