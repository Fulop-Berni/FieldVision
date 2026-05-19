import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateOperationTypeDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,31}$/, {
    message:
      'A kulcs csak kisbetűvel kezdődhet és kisbetűt, számot vagy aláhúzást tartalmazhat (max 32).',
  })
  key: string;

  @IsString()
  @MaxLength(80)
  label: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  color?: string;
}
