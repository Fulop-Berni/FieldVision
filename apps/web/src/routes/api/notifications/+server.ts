import { apiHandler } from '$lib/server/http/handle';
import { requireJwt } from '$lib/server/http/auth';
import { parseIntQuery } from '$lib/server/http/params';
import { notificationsService } from '$lib/server/services/notifications';

export const GET = apiHandler(async (event) => {
  const user = requireJwt(event.request);
  const limit = parseIntQuery(event.url.searchParams.get('limit'), 20);
  return notificationsService.list(user.sub, limit);
});