import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateParishDto {
  @IsString()
  name!: string;
}

export class UpdateParishSettingsDto {
  @IsOptional()
  @IsBoolean()
  requireStaffTwoFactor?: boolean;

  @IsOptional()
  @IsBoolean()
  followUpEnabled?: boolean;

  @IsOptional()
  @IsString()
  legalName?: string;

  @IsOptional()
  @IsString()
  charityNumber?: string;

  @IsOptional()
  @IsString()
  tagline?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsObject()
  serviceTimesJson?: object;

  @IsOptional()
  @IsObject()
  brandColorsJson?: object;

  @IsOptional()
  @IsObject()
  socialLinksJson?: object;

  @IsOptional()
  @IsString()
  bankAccountName?: string;

  @IsOptional()
  @IsString()
  bankAccountNumber?: string;

  @IsOptional()
  @IsString()
  bankSortCode?: string;

  @IsOptional()
  @IsString()
  whatsappCommunityLink?: string;

  @IsOptional()
  @IsBoolean()
  oauthLoginEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  socialAutoPostEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  xeroReconciliationEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappBusinessApiEnabled?: boolean;
}
