import { IsPhone } from '../../../common/validation/phone';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Gender } from '@prisma/client';

export enum VisitContext {
  FIRST_TIME = 'FIRST_TIME',
  VISITED_BEFORE = 'VISITED_BEFORE',
  WANT_TO_JOIN = 'WANT_TO_JOIN',
}

// A child added by their parent or guardian on the smart family form.
export class RegisterChildDto {
  @IsString()
  @MaxLength(60)
  firstName!: string;

  @IsString()
  @MaxLength(60)
  lastName!: string;

  @IsDateString()
  dateOfBirth!: string;

  // Required for everyone, children included (church decision 22/12/2026).
  @IsIn(['MALE', 'FEMALE'])
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus!: string;
}

// Another adult in the household (partner, grown-up child, relative).
export class RegisterAdultDto {
  @IsString()
  @MaxLength(60)
  firstName!: string;

  @IsString()
  @MaxLength(60)
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsPhone()
  phone!: string;

  @IsIn(['PARTNER', 'OTHER'])
  relationship!: 'PARTNER' | 'OTHER';

  @IsIn(['MALE', 'FEMALE'])
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus!: string;
}

export class ImNewDto {
  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsPhone()
  phone!: string;

  // Present on the online variant (the website's /im-new page)
  @IsOptional()
  @IsString()
  howHeard?: string;

  @IsOptional()
  @IsBoolean()
  isLocalToCarlisle?: boolean;

  // Present on the in-church QR variant (?visit=sunday)
  @IsOptional()
  @IsEnum(VisitContext)
  visitContext?: VisitContext;

  // Required on every form, both variants (church decision 22/12/2026).
  @IsIn(['MALE', 'FEMALE'])
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus!: string;

  @IsOptional()
  @IsString()
  referralCode?: string;

  // Smart family registration (all optional so the short QR form still works).
  @IsOptional()
  @IsString()
  @MaxLength(120)
  addressLine1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  postcode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  townCity?: string;

  // ISO country code for addresses outside the UK (e.g. "NG"); empty for the UK.
  @IsOptional()
  @IsString()
  @MaxLength(2)
  country?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => RegisterChildDto)
  children?: RegisterChildDto[];

  // "How many people live in your household, including you?"
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  householdSize?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => RegisterAdultDto)
  adults?: RegisterAdultDto[];

  // Required by the service whenever children are added.
  @IsOptional()
  @IsBoolean()
  guardianConfirmed?: boolean;
}
