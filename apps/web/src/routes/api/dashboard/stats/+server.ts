import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { dashboardService } from '$lib/server/services/dashboard';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return dashboardService.stats(user);
});