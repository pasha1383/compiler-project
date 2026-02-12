import { Injectable, Inject } from '@nestjs/common';
import { ILexerService, LEXER_SERVICE } from '../../domain/services/lexer.service.interface';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import { RobustParserService } from '../../domain/ast/parser.service';
import { RobustAstComparatorService } from '../../domain/ast/ast-comparator.service';

export interface CompareASTRobustInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareASTRobustOutput {
  analysisResultId: string;
  astSimilarity: number;
  status: AnalysisStatus;
  details: string;
}

@Injectable()
export class CompareASTRobustUseCase {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    private readonly parserService: RobustParserService,
    private readonly astComparator: RobustAstComparatorService,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareASTRobustInput, existingAnalysisResultId?: string): Promise<CompareASTRobustOutput> {
    console.log('=== ROBUST AST COMPARISON START ===');
    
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

      // Parse to AST using robust parser
      console.log('Parsing to AST with robust parser...');
      const ast1 = this.parserService.parse(tokenized1.tokens, submission1.language);
      const ast2 = this.parserService.parse(tokenized2.tokens, submission2.language);
      
      console.log('AST 1 - Total nodes:', ast1.totalNodes);
      console.log('AST 2 - Total nodes:', ast2.totalNodes);

      // Debug: Print tree structures
      console.log('\nAST 1 Structure:');
      this.astComparator.debugPrintTree(ast1.root);
      console.log('\nAST 2 Structure:');
      this.astComparator.debugPrintTree(ast2.root);

      // Compare ASTs using LCS-based structural comparison
      console.log('\nComparing ASTs with LCS...');
      const comparisonResult = this.astComparator.compare(ast1, ast2);
      
      const astSimilarity = comparisonResult.similarity;
      console.log('\nAST Similarity:', astSimilarity, '%');
      console.log('Details:', comparisonResult.details);

      // Fetch existing scores to combine
      const existingResult = await this.analysisResultRepository.findById(analysisResultId);
      const existingScores = existingResult?.similarityScores || [];
      
      // Remove any existing AST scores (keep only the latest)
      const filteredScores = existingScores.filter(s => s.level !== SimilarityLevel.AST);
      
      // Add AST score
      const combinedScores = [
        ...filteredScores,
        {
          level: SimilarityLevel.AST,
          score: astSimilarity,
          details: `Robust AST (LCS): ${comparisonResult.details}`,
        },
      ];
      
      // Calculate weighted overall similarity
      // Token: 30%, AST: 40%, CFG: 30%
      const weights = { token: 0.3, ast: 0.4, cfg: 0.3 };
      let weightedSum = 0;
      let totalWeight = 0;
      
      for (const score of combinedScores) {
        if (score.level === SimilarityLevel.TOKEN) {
          weightedSum += score.score * weights.token;
          totalWeight += weights.token;
        } else if (score.level === SimilarityLevel.AST) {
          weightedSum += score.score * weights.ast;
          totalWeight += weights.ast;
        } else if (score.level === SimilarityLevel.CFG) {
          weightedSum += score.score * weights.cfg;
          totalWeight += weights.cfg;
        }
      }
      
      const overallSimilarity = totalWeight > 0 
        ? Math.round(weightedSum / totalWeight)
        : astSimilarity;

      // Determine final verdict (threshold: 70%)
      const plagiarismDetected = overallSimilarity >= 70;

      // Update analysis result
      console.log('Updating analysis result...');
      const updatedResult = await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.COMPLETED,
        similarityScores: combinedScores,
        overallSimilarity: overallSimilarity,
        astScore: astSimilarity,
        finalVerdict: plagiarismDetected,
        completedAt: new Date(),
      });

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      console.log('=== ROBUST AST COMPARISON COMPLETE ===');

      return {
        analysisResultId: updatedResult.id,
        astSimilarity,
        status: AnalysisStatus.COMPLETED,
        details: comparisonResult.details,
      };
    } catch (error: any) {
      console.error('Robust AST Comparison Error:', error);
      
      // Update analysis result with error
      await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      });

      throw error;
    }
  }
}
