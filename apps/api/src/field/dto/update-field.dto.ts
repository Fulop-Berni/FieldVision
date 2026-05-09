import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpdateFieldDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  cropType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  cropKey?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100000)
  sizeHa?: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  harvestWindow?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  farmName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  owner?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  seasonTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  planting?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  harvest?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  yieldEst?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  growth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  soil?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastSample?: string;

  @IsOptional()
  @IsString()
  weatherNote?: string;

  @IsOptional()
  @IsString()
  soilNote?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  geometryInputId?: string | null;
}
