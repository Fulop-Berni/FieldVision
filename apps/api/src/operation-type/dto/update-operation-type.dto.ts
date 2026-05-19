import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateOperationTypeDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  color?: string;
}
