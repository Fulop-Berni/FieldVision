import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateFieldStereo70Dto {
  @IsOptional()
  @IsString()
  crs?: string;

  /**
   * List of rings; each ring is ≥3 [east, north] meter points in Stereo 70.
   * Matches the web client's `parseStereo70MultiText → rings` shape.
   */
  @IsArray()
  rings: [number, number][][];

  @IsOptional()
  @IsString()
  sourceText?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
