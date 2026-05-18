import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const TYPES = [
  'sowing',
  'fertilizing',
  'irrigation',
  'harvesting',
  'pesticide',
] as const;

const PRIORITIES = ['low', 'med', 'high'] as const;

export class UpdateOperationDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsIn(TYPES as unknown as string[])
  type?: (typeof TYPES)[number];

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
