import { IsEmail, IsString, MaxLength } from 'class-validator';

export class ChangeEmailDto {
  @IsEmail()
  @MaxLength(254)
  newEmail!: string;
}

export class ConfirmEmailDto {
  @IsString()
  token!: string;
}
