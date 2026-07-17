import { IsEmail, IsEnum, IsOptional } from 'class-validator';

export enum ResetMethod {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsEnum(ResetMethod)
  method?: ResetMethod;
}
