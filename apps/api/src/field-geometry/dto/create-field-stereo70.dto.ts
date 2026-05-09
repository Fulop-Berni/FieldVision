import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateFieldStereo70Dto {
  @IsOptional()
  @IsString()
  crs?: string;

  /**
   * Külső: gyűrűk listája. Gyűrű: legalább 3 [keleti, északi] pont (méter, Stereo70).
   * Megegyezik a front `parseStereo70MultiText` → `rings` szerkezetével.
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
