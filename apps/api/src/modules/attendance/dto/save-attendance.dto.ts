import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class SaveAttendanceDto {
  @IsDateString({}, { message: 'Please choose the date of the meeting.' })
  date!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  service!: string;

  @IsInt() @Min(0) @Max(5000) men!: number;
  @IsInt() @Min(0) @Max(5000) women!: number;
  @IsInt() @Min(0) @Max(5000) teens!: number;
  @IsInt() @Min(0) @Max(5000) children!: number;
  @IsOptional() @IsInt() @Min(0) @Max(5000) unidentified?: number;

  @IsOptional() @IsInt() @Min(0) @Max(5000) sundaySchool?: number;
  @IsOptional() @IsInt() @Min(0) @Max(5000) newComers?: number;
  @IsOptional() @IsInt() @Min(0) @Max(5000) newConverts?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
