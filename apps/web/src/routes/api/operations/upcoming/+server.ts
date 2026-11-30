import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseIntQuery } from '$lib/server/http/params';
import { operationService } from '$lib/server/services/operation';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const limit = parseIntQuery(event.url.searchParams.get('limit'), 3);
  return operationService.upcoming(user, limit);
});