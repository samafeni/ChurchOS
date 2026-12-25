import { IsPhone } from '../../../common/validation/phone';
import { IsBoolean, IsDateString, IsIn, IsObject, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

// Members edit their own details freely (church decision, 03/12/2026);
// name and date-of-birth changes are logged. Email changes go through
// POST /auth/email/change, which confirms the new address first.
export class UpdateMyProfileDto {
  // Required for everyone (fellowship placement), church decision 22/12/2026.
  @IsOptional()
  @IsIn(['MALE', 'FEMALE'])
  gender?: 'MALE' | 'FEMALE';

  @IsOptional()
  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  lastName?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsPhone()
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
  @IsBoolean()
  inChurchDirectory?: boolean;

  @IsOptional()
  @IsObject()
  emergencyContact?: { name: string; phone: string; relationship: string };

  // Month and year they started attending, as "2023-06".
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/)
  joinedChurchOn?: string;
}

export class PhotoUploadDto {
  @IsString()
  // Kept under the API's 100 KB request limit; the browser shrinks photos to fit.
  @MaxLength(100_000)
  dataUrl!: string;
}
