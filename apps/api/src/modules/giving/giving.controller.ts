import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GivingService } from './giving.service';
import { CreateGiftAidDeclarationDto } from './dto/create-gift-aid-declaration.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Giving')
@Controller('giving')
export class GivingController {
  constructor(private readonly givingService: GivingService) {}

  @Public()
  @Get('special-projects')
  async specialProjects() {
    return this.givingService.findSpecialProjectsPublic();
  }

  @Public()
  @Post('gift-aid-declarations')
  async createGiftAidDeclaration(@Body() dto: CreateGiftAidDeclarationDto) {
    return this.givingService.createGiftAidDeclaration(dto);
  }

  @Get('donations/me')
  async myDonations(@CurrentPerson() person: JwtPayload) {
    return this.givingService.findMyDonations(person.sub);
  }

  @Get('gift-aid/me')
  async myGiftAidStatus(@CurrentPerson() person: JwtPayload) {
    return this.givingService.findMyGiftAidStatus(person.sub);
  }
}
