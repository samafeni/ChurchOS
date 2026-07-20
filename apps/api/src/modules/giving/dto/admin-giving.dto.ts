import { IsBoolean, IsDateString, IsEnum, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { DonationCategory, DonationSource } from '@prisma/client';

export class CreateDonationDto {
  @IsOptional()
  @IsString()
  personId?: string;

  @IsEnum(DonationCategory)
  category!: DonationCategory;

  @IsNumber()
  @IsPositive()
  amount!: number;

  @IsEnum(DonationSource)
  source!: DonationSource;

  @IsOptional()
  @IsString()
  specialProjectId?: string;
}

export class CreateSpecialProjectDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @IsPositive()
  targetAmount!: number;

  @IsDateString()
  endDate!: string;
}
