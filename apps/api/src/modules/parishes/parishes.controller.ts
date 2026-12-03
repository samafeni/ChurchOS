import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ParishesService } from './parishes.service';
import { CreateParishDto, UpdateParishSettingsDto } from './dto/admin-parishes.dto';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Parishes')
@Controller('parishes')
export class ParishesController {
  constructor(private readonly parishesService: ParishesService) {}

  @Roles('SUPER_ADMIN')
  @Get()
  async list() {
    return this.parishesService.findAll();
  }

  @Roles('SUPER_ADMIN')
  @Post()
  async create(@Body() dto: CreateParishDto) {
    return this.parishesService.create(dto);
  }

  @Roles('SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN')
  @Get(':id/settings')
  async getSettings(@Param('id') id: string) {
    return this.parishesService.getSettingsById(id);
  }

  @Roles('SUPER_ADMIN')
  @Patch(':id/settings')
  async updateSettings(@Param('id') id: string, @Body() dto: UpdateParishSettingsDto) {
    return this.parishesService.updateSettingsById(id, dto);
  }
}
