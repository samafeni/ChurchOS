import { ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { RoleName } from '@prisma/client';

export class SetRolesDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(RoleName, { each: true })
  roles!: RoleName[];
}
