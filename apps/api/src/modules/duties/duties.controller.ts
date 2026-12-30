import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { DutiesService } from './duties.service';

@ApiTags('Duties')
@Controller('me/duties')
export class DutiesController {
  constructor(private readonly duties: DutiesService) {}

  /** The worker tools this person needs (drives the portal menu). */
  @Get()
  mine(@CurrentPerson() p: JwtPayload) {
    return this.duties.forPerson(p.sub, p.roles);
  }
}
