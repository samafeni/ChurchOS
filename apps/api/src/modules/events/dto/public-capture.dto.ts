import { IsEmail, IsString } from 'class-validator';

export class PublicCaptureDto {
  @IsString()
  eventId!: string;

  @IsString()
  name!: string;

  @IsEmail()
  email!: string;
}
