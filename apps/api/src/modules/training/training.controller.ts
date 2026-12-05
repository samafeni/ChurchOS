import { Body, Controller, Get, Param, Post, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TrainingService } from './training.service';
import { CreateCourseDto, UpdateCourseDto, CreateLessonDto, InviteToCourseDto } from './dto/admin-training.dto';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

function isAdmin(person: JwtPayload): boolean {
  return person.roles.includes('ADMIN') || person.roles.includes('SUPER_ADMIN');
}

@ApiTags('Training')
@Controller('training')
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Get('courses')
  async listCourses(@CurrentPerson() person: JwtPayload) {
    return isAdmin(person) ? this.trainingService.findAllAdmin() : this.trainingService.findVisibleForPerson(person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('courses')
  async createCourse(@Body() dto: CreateCourseDto) {
    return this.trainingService.createCourse(dto);
  }

  @Get('enrollments/me')
  async myEnrollments(@CurrentPerson() person: JwtPayload) {
    return this.trainingService.findMyEnrollments(person.sub);
  }

  @Get('courses/:id')
  async getCourse(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.trainingService.findByIdForPerson(id, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch('courses/:id')
  async updateCourse(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.trainingService.updateCourse(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('courses/:id/lessons')
  async addLesson(@Param('id') id: string, @Body() dto: CreateLessonDto) {
    return this.trainingService.addLesson(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('courses/:id/invite')
  async invite(@Param('id') id: string, @Body() dto: InviteToCourseDto, @CurrentPerson() person: JwtPayload) {
    return this.trainingService.invite(id, dto.personIds, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('courses/:id/enrolled')
  async enrolled(@Param('id') id: string) {
    return this.trainingService.listEnrolled(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN', 'TEAM_HOD')
  @Get('courses/:id/abandoned')
  async abandoned(@Param('id') id: string) {
    return this.trainingService.findAbandoned(id);
  }

  @Post('courses/:id/enroll')
  async enroll(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.trainingService.enrollSelf(id, person.sub);
  }

  @Post('lessons/:id/complete')
  async completeLesson(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.trainingService.completeLesson(id, person.sub);
  }

  @Post('lessons/:id/progress')
  async saveProgress(
    @Param('id') id: string,
    @Body('resumeSeconds') resumeSeconds: number,
    @CurrentPerson() person: JwtPayload,
  ) {
    return this.trainingService.saveResumePosition(id, person.sub, resumeSeconds);
  }
}
