import { IsPhone } from '../../../common/validation/phone';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { Gender, PersonStatus, LifecycleStage, PastoralStatus, FamilyRole } from '@prisma/client';

export class CreatePersonAdminDto {
  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsPhone()
  phone?: string;

  @IsIn(['MALE', 'FEMALE'])
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus!: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}

export class UpdatePersonAdminDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE'])
  gender?: Gender;

  // Fellowship placement depends on these (church decision 22/12/2026).
  @IsOptional()
  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus?: string;

  @IsOptional()
  @IsPhone()
  phone?: string;

  @IsOptional()
  @IsEnum(PersonStatus)
  status?: PersonStatus;

  @IsOptional()
  @IsEnum(LifecycleStage)
  lifecycleStage?: LifecycleStage;

  @IsOptional()
  @IsEnum(PastoralStatus)
  pastoralStatus?: PastoralStatus;

  @IsOptional()
  @IsBoolean()
  isBaptised?: boolean;

  @IsOptional()
  @IsBoolean()
  giftAidEligible?: boolean;

  @IsOptional()
  @IsString()
  familyId?: string;

  @IsOptional()
  @IsEnum(FamilyRole)
  familyRole?: FamilyRole;
}

export class AddPastoralNoteDto {
  @IsString()
  content!: string;
}
