import {
  IsEmail,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const ROLES = ['owner', 'maintainer', 'worker'] as const;

export class RegisterDto {
  @IsEmail()
  @MaxLength(160)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(120)
  password: string;

  @IsString()
  @MaxLength(80)
  name: string;

  @IsIn(ROLES as unknown as string[])
  role: (typeof ROLES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(160)
  placeLabel?: string;

  @IsOptional()
  @IsLatitude()
  placeLat?: number;

  @IsOptional()
  @IsLongitude()
  placeLng?: number;
}
