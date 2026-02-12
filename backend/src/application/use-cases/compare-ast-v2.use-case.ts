import { Injectable, Inject } from '@nestjs/common';
import { ILexerService, LEXER_SERVICE } from '../../domain/services/lexer.service.interface';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import { ParserService } from '../../infrastructure/services/parser-v2.service';
import { AstComparator } from '../../infrastructure/services/ast-comparator.service';

export interface CompareASTInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareASTOutput {
  analysisResultId: string;
  astSimilarity: number;
  status: AnalysisStatus;
  details: string;
}

@Injectable()
export class CompareASTUseCaseV2 {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    private readonly parserService: ParserService,
    private readonly astComparator: AstComparator,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareASTInput, existingAnalysisResultId?: string): Promise<CompareASTOutput> {
    console.log('=== AST COMPARISON V2 START ===');
    
    // Fetch both submissions
    const submission1 = await this.submissionRepository.findById(input.submissionId1);
    const submission2 = await this.submissionRepository.findById(input.submissionId2);

    if (!submission1 || !submission2) {
      throw new Error('One or both submissions not found');
    }

    // Validate content
    if (!submission1.content || submission1.content.length === 0) {
      throw new Error(`Submission ${input.submissionId1} has empty content`);
    }
    if (!submission2.content || submission2.content.length === 0) {
      throw new Error(`Submission ${input.submissionId2} has empty content`);
    }

    console.log('Submission 1 length:', submission1.content.length);
    console.log('Submission 2 length:', submission2.content.length);

    let analysisResultId: string;
    
    // Use existing analysis result or create new one
    if (existingAnalysisResultId) {
      analysisResultId = existingAnalysisResultId;
      await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.PROCESSING,
      });
    } else {
      const analysisResult = await this.analysisResultRepository.create({
        submissionId1: input.submissionId1,
        submissionId2: input.submissionId2,
        status: AnalysisStatus.PROCESSING,
        similarityScores: [],
        overallSimilarity: 0,
      });
      analysisResultId = analysisResult.id;
    }

    try {
      // Tokenize both codes
      console.log('Tokenizing...');
      const tokenized1 = this.lexerService.tokenize(submission1.content, submission1.language);
      const tokenized2 = this.lexerService.tokenize(submission2.content, submission2.language);
      
      console.log('Tokens 1:', tokenized1.tokens.length);
      console.log('Tokens 2:', tokenized2.tokens.length);

      // Parse to AST using V2 parser
      console.log('Parsing to AST...');
      let ast1, ast2;
      
      try {
        ast1 = this.parserService.parse(tokenized1.tokens, submission1.language);
        console.log('AST 1 parsed. Nodes:', ast1.nodeCount, 'Depth:', ast1.maxDepth);
      } catch (parseError) {
        console.error('Error parsing AST 1:', parseError);
        throw new Error(`Failed to parse file 1: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
      }

      try {
        ast2 = this.parserService.parse(tokenized2.tokens, submission2.language);
        console.log('AST 2 parsed. Nodes:', ast2.nodeCount, 'Depth:', ast2.maxDepth);
      } catch (parseError) {
        console.error('Error parsing AST 2:', parseError);
        throw new Error(`Failed to parse file 2: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
      }

      // Compare ASTs using structural comparison
      console.log('Comparing ASTs...');
      const comparisonResult = this.astComparator.compare(ast1, ast2);
      
      // Convert from 0-1 to 0-100 scale
      const astSimilarity = Math.round(comparisonResult.similarity * 100);
      console.log('AST Similarity:', astSimilarity, '%');
      console.log('Details:', comparisonResult.details);

      // Fetch existing scores to combine
      const existingResult = await this.analysisResultRepository.findById(analysisResultId);
      const existingScores = existingResult?.similarityScores || [];
      
      // Add AST score to existing scores
      const combinedScores = [
        ...existingScores,
        {
          level: SimilarityLevel.AST,
          score: astSimilarity,
          details: comparisonResult.details,
        },
      ];
      
      // Calculate combined overall similarity (already in 0-100 scale)
      const overallSimilarity = combinedScores.length > 0
        ? Math.round((combinedScores.reduce((sum, s) => sum + s.score, 0) / combinedScores.length))
        : astSimilarity;

      // Update analysis result
      console.log('Updating analysis result...');
      const updatedResult = await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.COMPLETED,
        similarityScores: combinedScores,
        overallSimilarity: overallSimilarity,
        astScore: astSimilarity,
        completedAt: new Date(),
      });

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      console.log('=== AST COMPARISON V2 COMPLETE ===');

      return {
        analysisResultId: updatedResult.id,
        astSimilarity,
        status: AnalysisStatus.COMPLETED,
        details: comparisonResult.details,
      };
    } catch (error: any) {
      console.error('AST Comparison Error:', error);
      
      // Update analysis result with error
      await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      });

      throw error;
    }
  }
}
