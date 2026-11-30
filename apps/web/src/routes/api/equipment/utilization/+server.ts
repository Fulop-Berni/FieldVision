import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseIntQuery } from '$lib/server/http/params';
import { equipmentService } from '$lib/server/services/equipment';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const days = parseIntQuery(event.url.searchParams.get('days'), 7);
  return equipmentService.utilization(user, days);
});