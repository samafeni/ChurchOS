import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { CertificateDesign, CertificateType } from '@prisma/client';

export class CreateCourseDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(CertificateType)
  certificateType!: CertificateType;

  @IsEnum(CertificateDesign)
  certificateDesign!: CertificateDesign;

  @IsOptional()
  @IsBoolean()
  requiresInvitation?: boolean;

  @IsOptional()
  @IsString()
  prerequisiteCourseId?: string;

  @IsOptional()
  @IsString()
  ministryTeamId?: string;
}

export class UpdateCourseDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  requiresInvitation?: boolean;

  @IsOptional()
  @IsString()
  prerequisiteCourseId?: string;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class CreateLessonDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  bunnyVideoId?: string;

  @IsOptional()
  @IsString()
  articleContent?: string;

  @IsOptional()
  @IsString()
  pdfUrl?: string;

  @IsOptional()
  @IsString()
  reflectionQuestion?: string;
}

export class InviteToCourseDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  personIds!: string[];
}
