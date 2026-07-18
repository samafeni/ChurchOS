import { IsEnum, IsInt, IsString, Min, MaxLength } from 'class-validator';
import { SermonReactionType } from '@prisma/client';

export class ReactToSermonDto {
  @IsEnum(SermonReactionType)
  type!: SermonReactionType;
}

export class CommentOnSermonDto {
  @IsString()
  @MaxLength(280)
  content!: string;
}

export class SaveSermonProgressDto {
  @IsInt()
  @Min(0)
  watchedSeconds!: number;
}
