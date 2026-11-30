import { apiHandler } from '$lib/server/http/handle';
import { requireJwt } from '$lib/server/http/auth';
import { notificationsService } from '$lib/server/services/notifications';

export const GET = apiHandler(async (event) => {
  const user = requireJwt(event.request);
  return notificationsService.unreadCount(user.sub);
});