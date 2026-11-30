import { apiHandler } from '$lib/server/http/handle';
import { readJsonBody } from '$lib/server/http/validate-dto';
import { LoginDto } from '$lib/server/dto/login.dto';
import { authService } from '$lib/server/services/auth';

export const POST = apiHandler(async ({ request }) => {
  const dto = await readJsonBody(request, LoginDto);
  return authService.login(dto);
});