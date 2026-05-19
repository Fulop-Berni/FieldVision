import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const PRIORITIES = ['low', 'med', 'high'] as const;

export class UpdateOperationDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,31}$/, {
    message:
      'A művelet típus kulcsa csak kisbetűvel kezdődhet, kisbetűt/számot/aláhúzást tartalmazhat (max 32).',
  })
  type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  typeLabel?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  fieldId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  crop?: string;

  @IsOptional()
  @IsISO8601()
  startAt?: string;

  @IsOptional()
  @IsISO8601()
  endAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  machineryIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  machinery?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  statusNote?: string;

  @IsOptional()
  @IsIn(PRIORITIES as unknown as string[])
  priority?: (typeof PRIORITIES)[number];

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  assigneeId?: string | null;
}
