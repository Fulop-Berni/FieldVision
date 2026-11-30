import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseIntQuery } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateActivityDto } from '$lib/server/dto/create-activity.dto';
import { activityService } from '$lib/server/services/activity';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const limit = parseIntQuery(event.url.searchParams.get('limit'), 5);
  return activityService.list(user, limit);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateActivityDto);
  return activityService.create(user, dto);
});