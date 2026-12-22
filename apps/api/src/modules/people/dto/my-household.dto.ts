import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Gender } from '@prisma/client';
import { IsPhone } from '../../../common/validation/phone';
import { RegisterChildDto } from './im-new.dto';

// A signed-in member completing their household from their profile.
export class SaveMyHouseholdDto {
  @IsString()
  @MaxLength(120)
  addressLine1!: string;

  // Required for UK addresses (checked in the service).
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

  // Only accepted when no date of birth is on record yet; changes after
  // that still go through the church office.
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus?: string;

  @IsOptional()
  @IsDateString()
  weddingAnniversary?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => RegisterChildDto)
  children?: RegisterChildDto[];

  @IsOptional()
  @IsBoolean()
  guardianConfirmed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  householdSize?: number;
}

// "Add your partner" from the member's household card.
export class AddPartnerDto {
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

  @IsDateString({}, { message: 'Please add their date of birth.' })
  dateOfBirth!: string;

  @IsIn(['MALE', 'FEMALE'], { message: 'Please choose male or female.' })
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'], { message: 'Please choose their marital status.' })
  maritalStatus!: string;

  // PARTNER (husband, wife, partner) or OTHER (another adult who lives
  // there, e.g. a grown-up son or a parent).
  @IsOptional()
  @IsIn(['PARTNER', 'OTHER'])
  relationship?: 'PARTNER' | 'OTHER';
}

// "How many people live in your household, including you?"
export class HouseholdSizeDto {
  @IsInt()
  @Min(1)
  @Max(20)
  size!: number;
}

// Correcting a child's details from the household picture.
export class UpdateChildDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  lastName?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE'])
  gender?: Gender;

  @IsOptional()
  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus?: string;
}

export class UpdateMemberDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}

export class JoinHouseholdDto {
  @IsString()
  @MaxLength(100)
  token!: string;
}
