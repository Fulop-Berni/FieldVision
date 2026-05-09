import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateActivityDto {
  @IsString()
  @MaxLength(160)
  title: string;

  @IsString()
  text: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  kind?: string;

  @IsOptional()
  @IsISO8601()
  happenedAt?: string;
}
