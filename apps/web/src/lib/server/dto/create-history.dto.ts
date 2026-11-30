import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateFieldHistoryDto {
  @IsString()
  @MaxLength(32)
  season: string;

  @IsString()
  @MaxLength(80)
  crop: string;

  @IsOptional()
  @IsString()
  note?: string;
}
