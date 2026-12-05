import { IsPhone } from '../../../common/validation/phone';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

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

  // Existing members: the month and year they started attending ("2023-06").
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/)
  joinedChurchOn?: string;
}
