import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { GivingService } from './giving.service';
import { CreateGiftAidDeclarationDto } from './dto/create-gift-aid-declaration.dto';
import { CreateDonationDto, CreateSpecialProjectDto, GiftAidClaimDto, ReportBankTransferDto } from './dto/admin-giving.dto';
import { BankGivingService } from './bank-giving.service';
import { XeroService } from './xero.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Giving')
@Controller('giving')
export class GivingController {
  constructor(
    private readonly givingService: GivingService,
    private readonly bank: BankGivingService,
    private readonly xero: XeroService,
  ) {}

  // ---- Bank transfers the giver tells us about --------------------------

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('bank-transfers')
  async reportBankTransfer(@Body() dto: ReportBankTransferDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.bank.report(dto, person?.sub);
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('bank-transfers')
  async listBankTransfers(@Query('status') status?: 'pending' | 'confirmed' | 'all') {
    return this.bank.listReported(status ?? 'pending');
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('bank-transfers/:id/confirm')
  async confirmBankTransfer(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.bank.confirm(id, person.sub, true);
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('bank-transfers/:id/reject')
  async rejectBankTransfer(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.bank.confirm(id, person.sub, false);
  }

  // ---- Gift Aid claim for HMRC and the weekly report ---------------------

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('gift-aid/claim')
  async giftAidClaim(@Query('from') from: string, @Query('to') to: string) {
    return this.bank.giftAidClaim(from, to);
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('gift-aid/claim/mark-claimed')
  async markClaimed(@Body() dto: GiftAidClaimDto) {
    return this.bank.markClaimed(dto.donationIds);
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('reports/weekly')
  async weekly(@Query('weeks') weeks?: string) {
    return this.bank.weeklyReport(Math.min(52, Math.max(1, Number(weeks) || 12)));
  }

  // ---- Xero --------------------------------------------------------------

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Get('xero')
  async xeroStatus() {
    return this.xero.status();
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('xero/connect')
  async xeroConnect() {
    return this.xero.connectUrl();
  }

  // Xero sends the browser back here after approval.
  @Public()
  @Get('xero/callback')
  async xeroCallback(@Query('code') code: string, @Query('state') state: string, @Res() res: Response) {
    const result = await this.xero.callback(code, state);
    return res.redirect(`/admin/giving?xero=${result}`);
  }

  @Roles('FINANCE_ADMIN', 'SUPER_ADMIN')
  @Post('xero/sync')
  async xeroSync() {
    return { summary: await this.xero.sync() };
  }

  @Roles('SUPER_ADMIN')
  @Post('xero/disconnect')
  async xeroDisconnect() {
    return this.xero.disconnect();
  }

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
