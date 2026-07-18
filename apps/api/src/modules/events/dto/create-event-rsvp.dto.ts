import { IsEmail, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateEventRsvpDto {
  @IsInt()
  @Min(0)
  guestCount!: number;

  @IsOptional()
  @IsString()
  guestName?: string;

  @IsOptional()
  @IsEmail()
  guestEmail?: string;
}
