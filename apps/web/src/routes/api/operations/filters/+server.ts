import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { operationService } from '$lib/server/services/operation';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const { searchParams } = event.url;
  return operationService.filters(user, {
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
  });
});