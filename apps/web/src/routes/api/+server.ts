import { apiHandler } from '$lib/server/http/handle';

export const GET = apiHandler(async () => 'Hello World!');