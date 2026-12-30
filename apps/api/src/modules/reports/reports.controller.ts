import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { REPORT_ROLES } from '../../common/auth/staff-roles';

@ApiTags('Reports')
@Roles(...REPORT_ROLES)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('people-growth')
  async peopleGrowth() {
    return this.reportsService.peopleGrowth();
  }

  @Get('attendance')
  async attendance() {
    return this.reportsService.attendance();
  }

  @Get('training')
  async training() {
    return this.reportsService.training();
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('giving')
  async giving() {
    return this.reportsService.giving();
  }

  @Get('engagement')
  async engagement() {
    return this.reportsService.engagement();
  }

  @Get('activity')
  async activity() {
    return this.reportsService.activity();
  }

  @Get('events')
  async events() {
    return this.reportsService.events();
  }

  @Get('referrals')
  async referrals() {
    return this.reportsService.referrals();
  }

  @Get('pastoral')
  async pastoral() {
    return this.reportsService.pastoral();
  }

  @Roles('SUPER_ADMIN')
  @Get('monthly-pdf')
  async monthlyPdf() {
    return this.reportsService.monthlyPdf();
  }
}
