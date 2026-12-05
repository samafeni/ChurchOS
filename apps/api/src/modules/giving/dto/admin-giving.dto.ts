import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEmail, IsEnum, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength } from 'class-validator';
import { IsPhone } from '../../../common/validation/phone';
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

// A giver tells the church about a bank transfer they have made.
export class ReportBankTransferDto {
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

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(100000)
  amount!: number;

  @IsDateString()
  giftDate!: string;

  @IsEnum(DonationCategory)
  category!: DonationCategory;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  bankReference?: string;

  @IsBoolean()
  ukResident!: boolean;

  // Gift Aid: only for UK taxpayers; needs the home address HMRC asks for.
  @IsBoolean()
  giftAid!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  houseNameNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  homeAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  postcode?: string;

  @IsOptional()
  @IsBoolean()
  coversFutureGifts?: boolean;
}

export class GiftAidClaimDto {
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  donationIds!: string[];
}
