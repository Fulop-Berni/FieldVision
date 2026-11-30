import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { equipmentService } from '$lib/server/services/equipment';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return equipmentService.stats(user);
});