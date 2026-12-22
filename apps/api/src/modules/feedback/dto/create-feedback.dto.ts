import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { FeedbackType } from '@prisma/client';

export class CreateFeedbackDto {
  @IsEnum(FeedbackType)
  type!: FeedbackType;

  @IsString()
  @MinLength(5, { message: 'Please write a little more.' })
  @MaxLength(4000)
  content!: string;

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  // Used by the public Contact page (type=GENERAL) so the pastor has
  // someone to reply to — irrelevant for anonymous portal feedback.
  @IsOptional()
  @IsString()
  guestName?: string;

  @IsOptional()
  @IsEmail()
  guestEmail?: string;
}
