import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateOperationTypeDto } from '$lib/server/dto/create-operation-type.dto';
import { operationTypeService } from '$lib/server/services/operation-type';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  return operationTypeService.list(user);
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateOperationTypeDto);
  return operationTypeService.create(user, dto);
});