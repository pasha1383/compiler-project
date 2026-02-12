import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Submission } from '../domain/entities/submission-typeorm.entity';
import { AnalysisResultTypeOrm } from '../domain/entities/analysis-result-typeorm.entity';
import { SubmissionRepository } from '../infrastructure/adapters/repositories/submission.repository';
import { AnalysisResultRepository } from '../infrastructure/adapters/repositories/analysis-result.repository';
import { SubmissionController } from '../infrastructure/adapters/controllers/submission.controller';
import { PlagiarismController } from '../infrastructure/adapters/controllers/plagiarism.controller';
import { SubmissionUseCase } from '../application/use-cases/submission.use-case';
import { PlagiarismDetectionUseCase } from '../application/use-cases/plagiarism-detection.use-case';
import { SUBMISSION_REPOSITORY } from '../domain/repositories/submission.repository.interface';
import { ANALYSIS_RESULT_REPOSITORY } from '../domain/repositories/analysis-result.repository.interface';

@Module({
  imports: [TypeOrmModule.forFeature([Submission, AnalysisResultTypeOrm])],
  controllers: [SubmissionController, PlagiarismController],
  providers: [
    {
      provide: SUBMISSION_REPOSITORY,
      useClass: SubmissionRepository,
    },
    {
      provide: ANALYSIS_RESULT_REPOSITORY,
      useClass: AnalysisResultRepository,
    },
    SubmissionUseCase,
    PlagiarismDetectionUseCase,
  ],
})
export class PlagiarismModule {}
