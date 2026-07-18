import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PeopleService } from './people.service';
import { ImNewDto } from './dto/im-new.dto';
import { MemberFormDto } from './dto/member-form.dto';
import { Public } from '../../common/decorators/public.decorator';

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
}
