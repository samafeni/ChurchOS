import { IsPhone } from '../../../common/validation/phone';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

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
  @IsPhone()
  guestPhone?: string;
}

// The person who asked answers a check-in: still praying, there's news, or
// God has answered.
export class PrayerUpdateDto {
  @IsIn(['STILL_PRAYING', 'NEWS', 'ANSWERED'])
  state!: 'STILL_PRAYING' | 'NEWS' | 'ANSWERED';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
