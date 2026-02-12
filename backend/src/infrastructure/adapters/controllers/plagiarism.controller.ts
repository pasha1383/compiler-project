import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { PlagiarismDetectionUseCase } from '../../../application/use-cases/plagiarism-detection.use-case';
import { CompareSubmissionsDto } from '../../../application/dtos/compare-submissions.dto';

@Controller('analysis')
export class PlagiarismController {
  constructor(private readonly plagiarismUseCase: PlagiarismDetectionUseCase) {}

  @Post('compare')
  @HttpCode(HttpStatus.CREATED)
  async compareSubmissions(@Body() compareDto: CompareSubmissionsDto) {
    return this.plagiarismUseCase.compareSubmissions(compareDto);
  }

  @Get('results')
  async getAllResults() {
    return this.plagiarismUseCase.getAllAnalysisResults();
  }

  @Get('results/:id')
  async getResultById(@Param('id') id: string) {
    return this.plagiarismUseCase.getAnalysisResult(id);
  }

  @Get('history/:submissionId')
  async getComparisonHistory(@Param('submissionId') submissionId: string) {
    return this.plagiarismUseCase.getComparisonHistory(submissionId);
  }
}
