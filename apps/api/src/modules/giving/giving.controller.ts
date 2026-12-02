import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GivingService } from './giving.service';
import { CreateGiftAidDeclarationDto } from './dto/create-gift-aid-declaration.dto';
import { CreateDonationDto, CreateSpecialProjectDto } from './dto/admin-giving.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Giving')
@Controller('giving')
export class GivingController {
  constructor(private readonly givingService: GivingService) {}

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('donations')
  async allDonations() {
    return this.givingService.findAllDonationsAdmin();
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('donations')
  async createDonation(@Body() dto: CreateDonationDto) {
    return this.givingService.createDonation(dto);
  }

  @Public()
  @Get('special-projects')
  async specialProjects() {
    return this.givingService.findSpecialProjectsPublic();
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('special-projects')
  async createSpecialProject(@Body() dto: CreateSpecialProjectDto) {
    return this.givingService.createSpecialProject(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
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
