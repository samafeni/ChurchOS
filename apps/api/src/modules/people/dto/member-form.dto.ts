import { IsBoolean, IsDateString, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { Gender } from '@prisma/client';

export class MemberFormDto {
  @IsString()
  personId!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsEnum(Gender)
  gender!: Gender;

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  @IsString()
  occupation?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsDateString()
  weddingAnniversary?: string;

  @IsOptional()
  @IsString()
  maritalStatus?: string;

  @IsOptional()
  @IsString()
  previousChurchName?: string;

  @IsOptional()
  @IsString()
  previousPastorName?: string;

  @IsOptional()
  @IsEmail()
  previousPastorEmail?: string;

  @IsOptional()
  @IsBoolean()
  previousWorkerStatus?: boolean;

  @IsOptional()
  @IsBoolean()
  isBaptised?: boolean;

  @IsOptional()
  @IsBoolean()
  wantsToVolunteer?: boolean;
}
