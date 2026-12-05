import { IsPhone } from '../../../common/validation/phone';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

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
}
