import { Controller, Get, Post, Put, Delete, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { SubmissionUseCase } from '../../../application/use-cases/submission.use-case';
import { CreateSubmissionDto, UpdateSubmissionDto } from '../../../application/dtos/submission.dto';

@Controller('submissions')
export class SubmissionController {
  constructor(private readonly submissionUseCase: SubmissionUseCase) {}

  @Get()
  async getAllSubmissions() {
    return this.submissionUseCase.getAllSubmissions();
  }

  @Get(':id')
  async getSubmissionById(@Param('id') id: string) {
    return this.submissionUseCase.getSubmissionById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createSubmission(@Body() createDto: CreateSubmissionDto) {
    return this.submissionUseCase.createSubmission(createDto);
  }

  @Put(':id')
  async updateSubmission(
    @Param('id') id: string,
    @Body() updateDto: UpdateSubmissionDto,
  ) {
    return this.submissionUseCase.updateSubmission(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSubmission(@Param('id') id: string) {
    await this.submissionUseCase.deleteSubmission(id);
  }
}
