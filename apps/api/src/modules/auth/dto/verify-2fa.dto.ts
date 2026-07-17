import { IsString, Length, IsOptional } from 'class-validator';

export class Verify2faDto {
  @IsString()
  @Length(6, 6)
  code!: string;

  // Present when confirming the 6-digit code after a password-only login
  // that still needs the second factor, rather than during enrollment.
  @IsOptional()
  @IsString()
  loginToken?: string;
}
