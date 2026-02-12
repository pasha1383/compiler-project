import { Injectable, Inject } from '@nestjs/common';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { Submission } from '../../domain/entities/submission.entity';
import { AnalysisResult } from '../../domain/entities/submission.entity';

export interface SubmissionHistoryItem {
  submission: Submission;
  comparisons: AnalysisResult[];
  averageSimilarity: number;
  plagiarismCount: number;
}

export interface GetSubmissionHistoryInput {
  submissionId: string;
}

export interface GetSubmissionHistoryOutput {
  submission: Submission;
  history: {
    analysisId: string;
    comparedWith: {
      id: string;
      filename: string;
      language: string;
    };
    tokenScore?: number;
    astScore?: number;
    cfgScore?: number;
    overallSimilarity: number;
    finalVerdict?: boolean;
    createdAt: Date;
    completedAt?: Date;
  }[];
  summary: {
    totalComparisons: number;
    averageSimilarity: number;
    plagiarismDetectedCount: number;
    highestSimilarity: number;
    lowestSimilarity: number;
  };
}

@Injectable()
export class GetSubmissionHistoryUseCase {
  constructor(
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: GetSubmissionHistoryInput): Promise<GetSubmissionHistoryOutput> {
    console.log('=== GET SUBMISSION HISTORY START ===');
    console.log('Submission ID:', input.submissionId);

    // Fetch submission
    const submission = await this.submissionRepository.findById(input.submissionId);
    if (!submission) {
      throw new Error(`Submission with ID ${input.submissionId} not found`);
    }

    // Get all analysis results where this submission is involved
    const allResults = await this.analysisResultRepository.findAll();
    const relatedResults = allResults.filter(
      result => result.submissionId1 === input.submissionId || result.submissionId2 === input.submissionId
    );

    console.log(`Found ${relatedResults.length} comparisons for this submission`);

    // Build history items
    const history: GetSubmissionHistoryOutput['history'] = [];
    let totalSimilarity = 0;
    let plagiarismCount = 0;
    let highestSimilarity = 0;
    let lowestSimilarity = 100;

    for (const result of relatedResults) {
      // Determine which submission was compared with
      const isSubmission1 = result.submissionId1 === input.submissionId;
      const otherSubmissionId = isSubmission1 ? result.submissionId2 : result.submissionId1;
      
      // Fetch other submission details
      const otherSubmission = await this.submissionRepository.findById(otherSubmissionId);
      
      // Extract individual scores
      const tokenScore = result.similarityScores.find(s => s.level === 'token')?.score;
      const astScore = result.similarityScores.find(s => s.level === 'ast')?.score;
      const cfgScore = result.similarityScores.find(s => s.level === 'cfg')?.score;

      history.push({
        analysisId: result.id,
        comparedWith: {
          id: otherSubmissionId,
          filename: otherSubmission?.filename || 'Unknown',
          language: otherSubmission?.language || 'unknown',
        },
        tokenScore,
        astScore,
        cfgScore,
        overallSimilarity: result.overallSimilarity,
        finalVerdict: result.finalVerdict,
        createdAt: result.createdAt,
        completedAt: result.completedAt,
      });

      // Update summary statistics
      totalSimilarity += result.overallSimilarity;
      if (result.finalVerdict) plagiarismCount++;
      if (result.overallSimilarity > highestSimilarity) highestSimilarity = result.overallSimilarity;
      if (result.overallSimilarity < lowestSimilarity) lowestSimilarity = result.overallSimilarity;
    }

    // Sort history by date (newest first)
    history.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const summary = {
      totalComparisons: relatedResults.length,
      averageSimilarity: relatedResults.length > 0 
        ? Math.round((totalSimilarity / relatedResults.length) * 100) / 100 
        : 0,
      plagiarismDetectedCount: plagiarismCount,
      highestSimilarity,
      lowestSimilarity: relatedResults.length > 0 ? lowestSimilarity : 0,
    };

    console.log('=== GET SUBMISSION HISTORY COMPLETE ===');
    console.log(`Total comparisons: ${summary.totalComparisons}`);
    console.log(`Average similarity: ${summary.averageSimilarity}%`);
    console.log(`Plagiarism detected: ${summary.plagiarismDetectedCount} times`);

    return {
      submission,
      history,
      summary,
    };
  }
}
