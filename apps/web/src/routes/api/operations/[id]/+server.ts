import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateOperationDto } from '$lib/server/dto/update-operation.dto';
import { operationService } from '$lib/server/services/operation';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return operationService.getOne(user, id);
});

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, UpdateOperationDto);
  return operationService.update(user, id, dto);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return operationService.remove(user, id);
});