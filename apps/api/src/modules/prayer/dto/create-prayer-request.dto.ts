import { IsBoolean, IsEmail, IsOptional, IsString } from 'class-validator';

export class CreatePrayerRequestDto {
  @IsString()
  category!: string;

  @IsString()
  request!: string;

  @IsOptional()
  @IsBoolean()
  isUrgent?: boolean;

  @IsOptional()
  @IsBoolean()
  shareAnonymously?: boolean;

  @IsOptional()
  @IsString()
  guestName?: string;

  @IsOptional()
  @IsEmail()
  guestEmail?: string;

  @IsOptional()
  @IsString()
  guestPhone?: string;
}
