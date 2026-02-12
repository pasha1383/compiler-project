import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { PlagiarismDetectionUseCase } from '../../../application/use-cases/plagiarism-detection.use-case';
import { CompareSubmissionsDto } from '../../../application/dtos/compare-submissions.dto';
import { CompareAllUseCase } from '../../../application/use-cases/compare-all.use-case';

@Controller('analysis')
export class PlagiarismController {
  constructor(
    private readonly plagiarismUseCase: PlagiarismDetectionUseCase,
    private readonly compareAllUseCase: CompareAllUseCase,
  ) {}

  @Post('compare')
  @HttpCode(HttpStatus.CREATED)
  async compareSubmissions(@Body() compareDto: CompareSubmissionsDto) {
    console.log('[PlagiarismController] Comparing submissions:', compareDto);
    const result = await this.compareAllUseCase.execute(compareDto);
    return result;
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
    console.log('[PlagiarismController] Getting history for submission:', submissionId);
    return this.plagiarismUseCase.getComparisonHistory(submissionId);
  }
}
