import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const STATUSES = ['available', 'in_use', 'maintenance'] as const;

export class UpdateEquipmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(STATUSES as unknown as string[])
  status?: (typeof STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  statusLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  specs?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  assignedFieldId?: string | null;

  @IsOptional()
  @IsString()
  alert?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(99_999_999_999)
  valueEur?: number;
}
