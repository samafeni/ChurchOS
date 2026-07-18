import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { Gender } from '@prisma/client';

export enum VisitContext {
  FIRST_TIME = 'FIRST_TIME',
  VISITED_BEFORE = 'VISITED_BEFORE',
  WANT_TO_JOIN = 'WANT_TO_JOIN',
}

export class ImNewDto {
  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  // Present on the online variant (rccgcarlisle.org/im-new)
  @IsOptional()
  @IsString()
  howHeard?: string;

  @IsOptional()
  @IsBoolean()
  isLocalToCarlisle?: boolean;

  // Present on the in-church QR variant (?visit=sunday)
  @IsOptional()
  @IsEnum(VisitContext)
  visitContext?: VisitContext;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsString()
  referralCode?: string;
}
