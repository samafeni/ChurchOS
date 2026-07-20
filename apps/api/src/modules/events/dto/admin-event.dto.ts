import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { EventType, EventFormat, EventPublishState } from '@prisma/client';

export class CreateEventDto {
  @IsString()
  title!: string;

  @IsEnum(EventType)
  type!: EventType;

  @IsEnum(EventFormat)
  format!: EventFormat;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional()
  @IsString()
  venue?: string;

  @IsOptional()
  @IsString()
  onlineJoinLink?: string;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @IsOptional()
  @IsInt()
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  waitlistEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresPreCapture?: boolean;

  @IsOptional()
  @IsEnum(EventPublishState)
  publishState?: EventPublishState;
}

export class UpdateEventDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsEnum(EventType) type?: EventType;
  @IsOptional() @IsEnum(EventFormat) format?: EventFormat;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsString() venue?: string;
  @IsOptional() @IsString() onlineJoinLink?: string;
  @IsOptional() @IsString() thumbnailUrl?: string;
  @IsOptional() @IsInt() capacity?: number;
  @IsOptional() @IsBoolean() waitlistEnabled?: boolean;
  @IsOptional() @IsBoolean() requiresPreCapture?: boolean;
}

export class PostponeEventDto {
  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsDateString()
  newDate?: string;

  @IsOptional()
  @IsBoolean()
  isTbc?: boolean;
}
