import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCropTypeDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  color?: string;
}
