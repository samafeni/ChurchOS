import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { TestimonyType } from '@prisma/client';

export class CreateTestimonyDto {
  @IsEnum(TestimonyType)
  type!: TestimonyType;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  @IsOptional()
  @IsString()
  sourcePrayerRequestId?: string;

  // From a guest's email link: links the testimony to their prayer request.
  @IsOptional()
  @IsString()
  prayerToken?: string;
}
