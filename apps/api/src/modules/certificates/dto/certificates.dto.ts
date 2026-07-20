import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CertificateType, CertificateDesign } from '@prisma/client';

export class IssueCertificateDto {
  @IsString()
  personId!: string;

  @IsEnum(CertificateType)
  type!: CertificateType;

  @IsEnum(CertificateDesign)
  design!: CertificateDesign;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class RevokeCertificateDto {
  @IsString()
  reason!: string;
}
