import { IsBoolean, IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateGiftAidDeclarationDto {
  @IsBoolean()
  isUkTaxpayer!: boolean;

  @IsString()
  homeAddress!: string;

  @IsString()
  postcode!: string;

  // Auto-matches to an existing Person by email (§6.10's standalone
  // /gift-aid form); if no match, the declaration is still recorded and can
  // be linked to a Person later by an admin.
  @IsOptional()
  @IsEmail()
  email?: string;
}
