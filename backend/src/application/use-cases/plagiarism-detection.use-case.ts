import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { AnalysisResult, AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import { 
  IAnalysisResultRepository, 
  ANALYSIS_RESULT_REPOSITORY 
} from '../../domain/repositories/analysis-result.repository.interface';
import { 
  ISubmissionRepository, 
  SUBMISSION_REPOSITORY 
} from '../../domain/repositories/submission.repository.interface';
import { CompareTokensUseCase } from './compare-tokens.use-case';
import { CompareASTRobustUseCase } from './compare-ast-robust.use-case';
import { CompareSubmissionsDto } from '../dtos/compare-submissions.dto';
import {CompareCFGUseCase} from "@/application/use-cases/compare-cfg.use-case";

@Injectable()
export class PlagiarismDetectionUseCase {
  constructor(
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    private readonly compareTokensUseCase: CompareTokensUseCase,
    private readonly compareASTUseCase: CompareASTRobustUseCase,
    private readonly compareCFGUseCase: CompareCFGUseCase,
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

    // Perform both token and AST comparison
    // First do token comparison which creates the analysis result
    const tokenResult = await this.compareTokensUseCase.execute({
      submissionId1: dto.submissionId1,
      submissionId2: dto.submissionId2,
    });

    // Then do AST comparison using the same analysis result
    const astResult = await this.compareASTUseCase.execute({
      submissionId1: dto.submissionId1,
      submissionId2: dto.submissionId2,
    }, tokenResult.analysisResultId);

    const cfgResult = await this.compareCFGUseCase.execute({
      submissionId1: dto.submissionId1,
      submissionId2: dto.submissionId2,
    }, tokenResult.analysisResultId)

    // Calculate combined overall similarity (average of token and AST, both in 0-100 scale)
    const combinedSimilarity = Math.round(
      (tokenResult.tokenSimilarity + astResult.astSimilarity + cfgResult.cfgSimilarity) / 3
    );

    // Determine final verdict (threshold: 70%)
    const plagiarismDetected = combinedSimilarity >= 70;

    // Update the analysis result with combined scores
    await this.analysisResultRepository.update(tokenResult.analysisResultId, {
      similarityScores: [
        {
          level: SimilarityLevel.TOKEN,
          score: tokenResult.tokenSimilarity,
          details: `Token-based similarity`,
        },
        {
          level: SimilarityLevel.AST,
          score: astResult.astSimilarity,
          details: `Robust AST (LCS): ${astResult.astSimilarity}%. ${astResult.details}`,
        },
        {
          level: SimilarityLevel.CFG,
          score: cfgResult.cfgSimilarity,
          details: `Robust AST (LCS): ${astResult.astSimilarity}%. ${astResult.details}`,
        },
      ],
      overallSimilarity: combinedSimilarity,
      astScore: astResult.astSimilarity,
      cfgScore: cfgResult.cfgSimilarity,
      finalVerdict: plagiarismDetected,
    });

    // Fetch and return the completed analysis result
    const analysisResult = await this.analysisResultRepository.findById(tokenResult.analysisResultId);
    if (!analysisResult) {
      throw new NotFoundException('Analysis result not found after comparison');
    }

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
