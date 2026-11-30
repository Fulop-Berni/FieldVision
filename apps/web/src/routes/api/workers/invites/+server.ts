import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { InviteWorkerDto } from '$lib/server/dto/invite-worker.dto';
import { workersService } from '$lib/server/services/workers';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return workersService.listInvites(user);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, InviteWorkerDto);
  return workersService.createInvite(user, dto);
});