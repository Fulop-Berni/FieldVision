import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { workersService } from '$lib/server/services/workers';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return workersService.listWorkers(user);
});