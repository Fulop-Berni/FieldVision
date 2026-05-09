import { IsISO8601, IsNumber, Max, Min } from 'class-validator';

export class LogUtilizationDto {
  @IsISO8601()
  day: string;

  @IsNumber()
  @Min(0)
  @Max(24)
  hours: number;
}
