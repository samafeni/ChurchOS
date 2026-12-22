import { IsPhone } from '../../../common/validation/phone';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  firstName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  lastName!: string;

  @IsEmail()
  email!: string;

  // Every new account gives a phone number so the church can follow up.
  @IsPhone()
  phone!: string;

  // Required for everyone (church decision 22/12/2026).
  @IsIn(['MALE', 'FEMALE'], { message: 'Please choose male or female.' })
  gender!: 'MALE' | 'FEMALE';

  @IsIn(['SINGLE', 'MARRIED', 'WIDOWED', 'DIVORCED', 'SEPARATED'], { message: 'Please choose your marital status.' })
  maritalStatus!: string;

  // Existing members: the month and year they started attending ("2023-06").
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/)
  joinedChurchOn?: string;
}
