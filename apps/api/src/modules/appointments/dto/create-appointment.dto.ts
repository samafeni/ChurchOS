import { IsDateString, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { AppointmentMode } from '@prisma/client';

export class CreateAppointmentDto {
  @IsEnum(AppointmentMode)
  mode!: AppointmentMode;

  @IsDateString()
  scheduledAt!: string;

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
