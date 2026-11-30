import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { UpdateOperationTypeDto } from '$lib/server/dto/update-operation-type.dto';
import { operationTypeService } from '$lib/server/services/operation-type';

export const PATCH = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, UpdateOperationTypeDto);
  return operationTypeService.update(user, id, dto);
});

export const DELETE = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  return operationTypeService.remove(user, id);
});