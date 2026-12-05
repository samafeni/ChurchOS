import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { IsPhone } from '../../../common/validation/phone';
import { RegisterChildDto } from './im-new.dto';

// A signed-in member completing their household from their profile.
export class SaveMyHouseholdDto {
  @IsString()
  @MaxLength(120)
  addressLine1!: string;

  @IsString()
  @MaxLength(10)
  postcode!: string;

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

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}

export class JoinHouseholdDto {
  @IsString()
  @MaxLength(100)
  token!: string;
}
