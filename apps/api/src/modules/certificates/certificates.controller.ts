import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CertificateStatus } from '@prisma/client';
import { CertificatesService } from './certificates.service';
import { IssueCertificateDto, RevokeCertificateDto } from './dto/certificates.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get()
  async queue(@Query('status') status?: CertificateStatus) {
    return this.certificatesService.findQueue(status);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async issue(@Body() dto: IssueCertificateDto) {
    return this.certificatesService.issueManual(dto);
  }

  @Get('me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.certificatesService.findMine(person.sub);
  }

  @Get('me/:id')
  async mineOne(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.certificatesService.findMineById(id, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/approve')
  async approve(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.certificatesService.approve(id, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/revoke')
  async revoke(@Param('id') id: string, @Body() dto: RevokeCertificateDto) {
    return this.certificatesService.revoke(id, dto.reason);
  }
}
