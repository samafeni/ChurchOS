import { IsArray, IsEnum, IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export type BroadcastScope = 'EVERYONE' | 'TEAM' | 'SEGMENT' | 'INDIVIDUAL';
export type BroadcastChannel = 'EMAIL' | 'SMS' | 'PORTAL' | 'WHATSAPP' | 'ALL';

export class SegmentFilterDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  pastoralStatus?: string;
}

export class CreateBroadcastDto {
  @IsIn(['EVERYONE', 'TEAM', 'SEGMENT', 'INDIVIDUAL'])
  scope!: BroadcastScope;

  @IsIn(['EMAIL', 'SMS', 'PORTAL', 'WHATSAPP', 'ALL'])
  channel!: BroadcastChannel;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsString()
  teamId?: string;

  @IsOptional()
  @IsObject()
  segmentFilter?: SegmentFilterDto;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  personIds?: string[];
}

export class UpdateTemplateDto {
  @IsOptional()
  @IsString()
  subject?: string;

  @IsString()
  body!: string;
}
