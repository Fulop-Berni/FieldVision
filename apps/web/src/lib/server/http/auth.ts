import type { RequestEvent } from '@sveltejs/kit';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from './errors';

export type JwtPayload = { sub: string; email: string };

function jwtSecret(): string {
  return process.env.AUTH_JWT_SECRET ?? 'fieldvision-dev';
}

export function signJwt(payload: JwtPayload): string {
  const expiresIn = process.env.AUTH_JWT_EXPIRES_IN ?? '7d';
  return jwt.sign(payload, jwtSecret(), { expiresIn } as jwt.SignOptions);
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, jwtSecret()) as JwtPayload;
}

export function readBearerToken(request: Request): string {
  const header = request.headers.get('authorization');
  if (!header) {
    throw new UnauthorizedError('Hiányzó Authorization fejléc.');
  }
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('Érvénytelen Authorization fejléc.');
  }
  return token;
}

export function requireJwt(request: Request): JwtPayload {
  const token = readBearerToken(request);
  try {
    return verifyJwt(token);
  } catch {
    throw new UnauthorizedError('Érvénytelen vagy lejárt token.');
  }
}

export async function requireUser(event: RequestEvent) {
  const payload = requireJwt(event.request);
  const { authService } = await import('../services/auth');
  return authService.findEntityById(payload.sub);
}