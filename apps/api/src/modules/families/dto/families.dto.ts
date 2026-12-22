import { IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Gender } from '@prisma/client';

export class CreateFamilyDto {
  @IsString()
  householdName!: string;

  @IsOptional()
  @IsString()
  primaryContactId?: string;
}

export class UpdateFamilyDto {
  @IsOptional()
  @IsString()
  householdName?: string;

  // Church office only: correct how many people live in the household.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  expectedSize?: number;

  @IsOptional()
  @IsString()
  primaryContactId?: string;
}

export class CreateFamilyChildDto {
  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsIn(['MALE', 'FEMALE'])
  gender!: Gender;

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'])
  maritalStatus!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class UpdateFamilyChildDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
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

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
