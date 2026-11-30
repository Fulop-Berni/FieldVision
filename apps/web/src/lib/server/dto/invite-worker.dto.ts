import { IsEmail, IsIn, IsOptional, MaxLength } from 'class-validator';

const ROLES = ['worker', 'maintainer'] as const;

export class InviteWorkerDto {
  @IsEmail()
  @MaxLength(160)
  email: string;

  @IsOptional()
  @IsIn(ROLES as unknown as string[])
  role?: (typeof ROLES)[number];
}
