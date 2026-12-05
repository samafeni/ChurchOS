import { IsPhone } from '../../../common/validation/phone';
import { IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested, ArrayMaxSize, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { AppointmentMode } from '@prisma/client';

export class CreateAppointmentDto {
  @IsEnum(AppointmentMode)
  mode!: AppointmentMode;

  @IsDateString()
  scheduledAt!: string;

  @IsString()
  @MaxLength(120)
  guestName!: string;

  @IsEmail()
  guestEmail!: string;

  @IsPhone()
  guestPhone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class RespondAppointmentDto {
  @IsIn(['CONFIRM', 'RESCHEDULE', 'DECLINE', 'COMPLETE'])
  action!: 'CONFIRM' | 'RESCHEDULE' | 'DECLINE' | 'COMPLETE';

  // New time, for RESCHEDULE.
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  // Meeting link for online appointments (Teams, Zoom...).
  @IsOptional()
  @IsString()
  @MaxLength(500)
  onlineLink?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class AvailabilityRowDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @Matches(/^\d{2}:\d{2}$/)
  startTime!: string;

  @Matches(/^\d{2}:\d{2}$/)
  endTime!: string;

  @IsInt()
  @Min(15)
  @Max(240)
  slotDurationMinutes!: number;

  @IsInt()
  @Min(0)
  @Max(120)
  bufferMinutes!: number;
}

export class SetAvailabilityDto {
  @IsArray()
  @ArrayMaxSize(14)
  @ValidateNested({ each: true })
  @Type(() => AvailabilityRowDto)
  rows!: AvailabilityRowDto[];
}
