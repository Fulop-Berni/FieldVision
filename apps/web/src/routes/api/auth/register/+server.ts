import { apiHandler } from '$lib/server/http/handle';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { RegisterDto } from '$lib/server/dto/register.dto';
import { authService } from '$lib/server/services/auth';

export const POST = apiHandler(async ({ request }) => {
  const dto = await readJsonBody(request, RegisterDto);
  return authService.register(dto);
});