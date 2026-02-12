import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { AnalysisResult, AnalysisStatus } from '../../domain/entities/submission.entity';
import { 
  IAnalysisResultRepository, 
  ANALYSIS_RESULT_REPOSITORY 
} from '../../domain/repositories/analysis-result.repository.interface';
import { 
  ISubmissionRepository, 
  SUBMISSION_REPOSITORY 
} from '../../domain/repositories/submission.repository.interface';
import { CompareSubmissionsDto } from '../dtos/compare-submissions.dto';

@Injectable()
export class PlagiarismDetectionUseCase {
  constructor(
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
  ) {}

  async compareSubmissions(dto: CompareSubmissionsDto): Promise<AnalysisResult> {
    // Verify both submissions exist
    const submission1 = await this.submissionRepository.findById(dto.submissionId1);
    const submission2 = await this.submissionRepository.findById(dto.submissionId2);

    if (!submission1) {
      throw new NotFoundException(`Submission with ID ${dto.submissionId1} not found`);
    }
    if (!submission2) {
      throw new NotFoundException(`Submission with ID ${dto.submissionId2} not found`);
    }

    // Create analysis result
    const analysisResult = await this.analysisResultRepository.create({
      submissionId1: dto.submissionId1,
      submissionId2: dto.submissionId2,
      status: AnalysisStatus.PENDING,
      similarityScores: [],
      overallSimilarity: 0,
    });

    return analysisResult;
  }

  async getAnalysisResult(id: string): Promise<AnalysisResult> {
    const result = await this.analysisResultRepository.findById(id);
    if (!result) {
      throw new NotFoundException(`Analysis result with ID ${id} not found`);
    }
    return result;
  }

  async getAllAnalysisResults(): Promise<AnalysisResult[]> {
    return this.analysisResultRepository.findAll();
  }

  async getComparisonHistory(submissionId: string): Promise<AnalysisResult[]> {
    const allResults = await this.analysisResultRepository.findAll();
    return allResults.filter(
      result => result.submissionId1 === submissionId || result.submissionId2 === submissionId
    );
  }
}
