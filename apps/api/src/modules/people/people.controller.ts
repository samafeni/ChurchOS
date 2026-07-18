import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PeopleService } from './people.service';
import { ImNewDto } from './dto/im-new.dto';
import { MemberFormDto } from './dto/member-form.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('People')
@Controller('people')
export class PeopleController {
  constructor(private readonly peopleService: PeopleService) {}

  @Public()
  @Post('public/im-new')
  async imNew(@Body() dto: ImNewDto) {
    return this.peopleService.createVisitor(dto);
  }

  @Public()
  @Post('public/member-form')
  async memberForm(@Body() dto: MemberFormDto) {
    return this.peopleService.completeMemberForm(dto);
  }

  @Get('me')
  async me(@CurrentPerson() person: JwtPayload) {
    return this.peopleService.findMe(person.sub);
  }

  @Patch('me')
  async updateMe(@Body() dto: UpdateMyProfileDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.updateMe(person.sub, dto);
  }
}
