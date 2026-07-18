import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

// Deliberately excludes firstName/lastName/email/dateOfBirth — those
// require admin approval (§10.3) and aren't self-service fields at all.
export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  alternativePhone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  occupation?: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;

  @IsOptional()
  @IsBoolean()
  inChurchDirectory?: boolean;

  @IsOptional()
  @IsObject()
  emergencyContact?: { name: string; phone: string; relationship: string };
}
