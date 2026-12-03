import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateSermonDto {
  @IsString()
  title!: string;

  // One of these: a Bunny.net video id, or a YouTube link / video id.
  @IsOptional()
  @IsString()
  bunnyVideoId?: string;

  @IsOptional()
  @IsString()
  youtube?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  topic?: string;

  @IsOptional()
  @IsString()
  seriesId?: string;

  @IsOptional()
  @IsString()
  speakerId?: string;

  @IsOptional()
  @IsBoolean()
  allowDownload?: boolean;

  @IsOptional()
  @IsBoolean()
  allowReactions?: boolean;

  @IsOptional()
  @IsBoolean()
  allowComments?: boolean;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

export class UpdateSermonDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() bunnyVideoId?: string;
  @IsOptional() @IsString() youtube?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() seriesId?: string;
  @IsOptional() @IsString() speakerId?: string;
  @IsOptional() @IsBoolean() allowDownload?: boolean;
  @IsOptional() @IsBoolean() allowReactions?: boolean;
  @IsOptional() @IsBoolean() allowComments?: boolean;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}
