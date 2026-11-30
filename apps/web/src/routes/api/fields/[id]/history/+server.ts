import { apiHandler } from '$lib/server/http/handle';
import { requireUser } from '$lib/server/http/auth';
import { parseUuid } from '$lib/server/http/params';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { CreateFieldHistoryDto } from '$lib/server/dto/create-history.dto';
import { fieldService } from '$lib/server/services/field';

export const POST = apiHandler(async (event) => {
  const user = await requireUser(event);
  const id = parseUuid(event.params.id!);
  const dto = await readJsonBody(event.request, CreateFieldHistoryDto);
  return fieldService.addHistory(user, id, dto);
});