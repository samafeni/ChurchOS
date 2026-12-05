import { ArrayUnique, IsArray, IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { RoleName } from '@prisma/client';

export class SetRolesDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(RoleName, { each: true })
  roles!: RoleName[];
}

export class SetVulnerableDto {
  @IsBoolean()
  isVulnerable!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
