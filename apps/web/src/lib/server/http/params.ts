import { BadRequestError } from './errors';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseUuid(value: string, label = 'id'): string {
  if (!UUID_RE.test(value)) {
    throw new BadRequestError(`Érvénytelen ${label} (UUID kell).`);
  }
  return value;
}

export function parseIntQuery(
  value: string | null,
  fallback: number,
): number {
  if (value === null || value === '') return fallback;
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) {
    throw new BadRequestError('Érvénytelen szám query paraméter.');
  }
  return n;
}