import { Injectable, Inject } from '@nestjs/common';
import { ILexerService, LEXER_SERVICE } from '../../domain/services/lexer.service.interface';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisResult, AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';

export interface CompareTokensInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareTokensOutput {
  analysisResultId: string;
  tokenSimilarity: number;
  status: AnalysisStatus;
}

@Injectable()
export class CompareTokensUseCase {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareTokensInput): Promise<CompareTokensOutput> {
    // Fetch both submissions
    const submission1 = await this.submissionRepository.findById(input.submissionId1);
    const submission2 = await this.submissionRepository.findById(input.submissionId2);

    if (!submission1 || !submission2) {
      throw new Error('One or both submissions not found');
    }

    // VALIDATION: Ensure content exists
    if (!submission1.content || submission1.content.length === 0) {
      throw new Error(`Submission ${input.submissionId1} has empty content`);
    }
    if (!submission2.content || submission2.content.length === 0) {
      throw new Error(`Submission ${input.submissionId2} has empty content`);
    }

    // DEBUG: Log submission contents
    console.log('=== TOKEN COMPARISON DEBUG ===');
    console.log('Submission 1 content length:', submission1.content.length);
    console.log('Submission 2 content length:', submission2.content.length);
    console.log('Submission 1 content (first 50 chars):', submission1.content.substring(0, 50));
    console.log('Submission 2 content (first 50 chars):', submission2.content.substring(0, 50));
    console.log('Contents match:', submission1.content === submission2.content);

    // Create analysis result entry
    let analysisResult = await this.analysisResultRepository.create({
      submissionId1: input.submissionId1,
      submissionId2: input.submissionId2,
      status: AnalysisStatus.PROCESSING,
      similarityScores: [],
      overallSimilarity: 0,
    });

    try {
      // Tokenize both codes
      const tokenized1 = this.lexerService.tokenize(submission1.content, submission1.language);
      const tokenized2 = this.lexerService.tokenize(submission2.content, submission2.language);

      // DEBUG: Log token information
      console.log('=== TOKENIZATION RESULTS ===');
      console.log('File 1 - Total tokens:', tokenized1.tokens.length);
      console.log('File 1 - Normalized tokens:', tokenized1.normalizedTokens.length);
      console.log('File 2 - Total tokens:', tokenized2.tokens.length);
      console.log('File 2 - Normalized tokens:', tokenized2.normalizedTokens.length);
      console.log('File 1 normalized (first 10):', tokenized1.normalizedTokens.slice(0, 10));
      console.log('File 2 normalized (first 10):', tokenized2.normalizedTokens.slice(0, 10));

      // Calculate Jaccard similarity on normalized tokens
      const tokenSimilarity = this.calculateJaccardSimilarity(
        tokenized1.normalizedTokens,
        tokenized2.normalizedTokens,
      );

      console.log('Calculated similarity:', tokenSimilarity);
      console.log('========================');

      // Update analysis result with token score
      const updatedResult = await this.analysisResultRepository.update(analysisResult.id, {
        status: AnalysisStatus.COMPLETED,
        similarityScores: [
          {
            level: SimilarityLevel.TOKEN,
            score: tokenSimilarity,
            details: `Token count: ${tokenized1.normalizedTokens.length} vs ${tokenized2.normalizedTokens.length}`,
          },
        ],
        overallSimilarity: tokenSimilarity,
        completedAt: new Date(),
      });

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      return {
        analysisResultId: updatedResult.id,
        tokenSimilarity,
        status: AnalysisStatus.COMPLETED,
      };
    } catch (error: any) {
      // Update analysis result with error
      await this.analysisResultRepository.update(analysisResult.id, {
        status: AnalysisStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      });

      throw error;
    }
  }

  /**
   * Calculate Jaccard Similarity between two sets of tokens
   * J(A, B) = |A ∩ B| / |A ∪ B|
   * Returns a score between 0 and 100
   */
  private calculateJaccardSimilarity(tokens1: string[], tokens2: string[]): number {
    console.log('=== JACCARD CALCULATION DEBUG ===');
    console.log('Input tokens1 count:', tokens1?.length);
    console.log('Input tokens2 count:', tokens2?.length);
    
    // Safety check: ensure we're working with string arrays
    if (!Array.isArray(tokens1) || !Array.isArray(tokens2)) {
      console.error('ERROR: tokens1 or tokens2 is not an array!');
      console.log('typeof tokens1:', typeof tokens1);
      console.log('typeof tokens2:', typeof tokens2);
      return 0;
    }
    
    // Check first token type
    if (tokens1.length > 0) {
      console.log('First token1 type:', typeof tokens1[0], 'value:', tokens1[0]);
    }
    if (tokens2.length > 0) {
      console.log('First token2 type:', typeof tokens2[0], 'value:', tokens2[0]);
    }
    
    console.log('tokens1 (first 5):', tokens1.slice(0, 5));
    console.log('tokens2 (first 5):', tokens2.slice(0, 5));

    if (tokens1.length === 0 && tokens2.length === 0) {
      console.log('Both token arrays are empty, returning 100%');
      return 100; // Both empty = identical
    }

    if (tokens1.length === 0 || tokens2.length === 0) {
      console.log('One token array is empty, returning 0%');
      return 0; // One empty, one not = completely different
    }

    // CRITICAL FIX: Compare actual string values, not object references
    const normalizedTokens1 = tokens1.map(t => String(t).toLowerCase().trim());
    const normalizedTokens2 = tokens2.map(t => String(t).toLowerCase().trim());

    const set1 = new Set(normalizedTokens1);
    const set2 = new Set(normalizedTokens2);

    console.log('Set1 size (unique tokens):', set1.size);
    console.log('Set2 size (unique tokens):', set2.size);
    console.log('Set1 contents (first 5):', [...set1].slice(0, 5));
    console.log('Set2 contents (first 5):', [...set2].slice(0, 5));

    // Calculate intersection
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    console.log('Intersection size:', intersection.size);
    console.log('Intersection contents (first 5):', [...intersection].slice(0, 5));

    // Calculate union
    const union = new Set([...set1, ...set2]);
    console.log('Union size:', union.size);

    // Jaccard similarity
    const similarity = intersection.size / union.size;
    console.log('Raw similarity (0-1):', similarity);

    // Convert to percentage (0-100)
    const percentage = Math.round(similarity * 10000) / 100;
    console.log('Final percentage:', percentage);
    console.log('================================');

    return percentage;
  }
}
