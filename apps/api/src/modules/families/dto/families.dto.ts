import { IsDateString, IsEmail, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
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

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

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
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
