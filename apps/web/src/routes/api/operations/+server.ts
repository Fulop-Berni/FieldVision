import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateOperationDto } from '$lib/server/dto/create-operation.dto';
import { operationService } from '$lib/server/services/operation';

export const GET = apiHandler(async (event) => {
  const user = await requireUser(event);
  const { searchParams } = event.url;
  return operationService.list(user, {
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    type: searchParams.get('type') ?? undefined,
    fieldId: searchParams.get('fieldId') ?? undefined,
  });
});

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const dto = await readJsonBody(event.request, CreateOperationDto);
  return operationService.create(user, dto);
});