import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { ClassConstructor } from 'class-transformer';
import { BadRequestError } from './errors';

export async function parseAndValidateDto<T extends object>(
  cls: ClassConstructor<T>,
  body: unknown,
): Promise<T> {
  const instance = plainToInstance(cls, body, {
    enableImplicitConversion: true,
    excludeExtraneousValues: false,
  });
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    const messages = errors
      .flatMap((e) => Object.values(e.constraints ?? {}))
      .filter(Boolean);
    throw new BadRequestError(messages[0] ?? 'Érvénytelen kérés.');
  }
  return instance;
}

export async function readJsonBody<T extends object>(
  request: Request,
  cls: ClassConstructor<T>,
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError('Érvénytelen JSON.');
  }
  return parseAndValidateDto(cls, raw);
}