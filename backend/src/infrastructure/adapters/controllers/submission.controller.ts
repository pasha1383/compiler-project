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
    console.log('[SubmissionController] Creating submission:', createDto.filename);
    const result = await this.submissionUseCase.createSubmission(createDto);
    console.log('[SubmissionController] Submission created with ID:', result.id);
    return result;
  }

  @Put(':id')
  async updateSubmission(
    @Param('id') id: string,
    @Body() updateDto: UpdateSubmissionDto,
  ) {
    console.log('[SubmissionController] Updating submission:', id);
    return this.submissionUseCase.updateSubmission(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSubmission(@Param('id') id: string) {
    console.log('[SubmissionController] Deleting submission:', id);
    await this.submissionUseCase.deleteSubmission(id);
  }
}
