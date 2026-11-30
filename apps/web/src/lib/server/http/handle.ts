import { json, type RequestHandler } from '@sveltejs/kit';
import { HttpError, errorResponse } from './errors';

export function apiHandler(
  fn: Parameters<RequestHandler>[0] extends infer E
    ? (event: E) => Promise<unknown>
    : never,
): RequestHandler {
  return async (event) => {
    try {
      const result = await fn(event);
      if (result instanceof Response) return result;
      if (result === undefined) return new Response(null, { status: 204 });
      return json(result);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export { HttpError };