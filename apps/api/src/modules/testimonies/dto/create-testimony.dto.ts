import { TestimonyType } from '@prisma/client';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTestimonyDto {
  @IsEnum(TestimonyType)
  type!: TestimonyType;

  @IsOptional()
  @IsString()
  @MaxLength(6000)
  content?: string;

  // Older form: a link to a video elsewhere.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  videoUrl?: string;

  // A video recorded or uploaded on the website (from /testimonies/video-upload).
  @IsOptional()
  @IsString()
  @MaxLength(120)
  videoBlobName?: string;

  // LIVE: the Sunday chosen from /testimonies/live-sundays (YYYY-MM-DD).
  @IsOptional()
  @IsDateString()
  liveSunday?: string;

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsEmail({}, { message: 'Please check your email address.' }) @MaxLength(200) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;

  @IsOptional() @IsBoolean() isUnder18?: boolean;
  @IsOptional() @IsBoolean() guardianConsent?: boolean;

  @IsOptional()
  @IsString()
  sourcePrayerRequestId?: string;

  @IsOptional()
  @IsString()
  prayerToken?: string;
}

export class VideoUploadDto {
  @IsString()
  @MaxLength(100)
  mimeType!: string;
}
