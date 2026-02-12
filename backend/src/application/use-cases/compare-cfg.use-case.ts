import { Injectable, Inject } from '@nestjs/common';
import { ILexerService, LEXER_SERVICE } from '../../domain/services/lexer.service.interface';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import { ParserService } from '../../infrastructure/services/parser-v2.service';
import { CfgGeneratorService } from '../../infrastructure/services/cfg-generator.service';
import { CfgComparator } from '../../infrastructure/services/cfg-comparator.service';

export interface CompareCFGInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareCFGOutput {
  analysisResultId: string;
  cfgSimilarity: number;
  status: AnalysisStatus;
  details: string;
}

@Injectable()
export class CompareCFGUseCase {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    private readonly parserService: ParserService,
    private readonly cfgGeneratorService: CfgGeneratorService,
    private readonly cfgComparator: CfgComparator,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareCFGInput, existingAnalysisResultId?: string): Promise<CompareCFGOutput> {
    console.log('=== CFG COMPARISON START ===');
    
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

      // Parse to AST
      console.log('Parsing to AST...');
      const ast1 = this.parserService.parse(tokenized1.tokens, submission1.language);
      const ast2 = this.parserService.parse(tokenized2.tokens, submission2.language);
      
      console.log('AST 1 - Nodes:', ast1.nodeCount);
      console.log('AST 2 - Nodes:', ast2.nodeCount);

      // Generate CFG from AST
      console.log('Generating CFG...');
      const cfg1 = this.cfgGeneratorService.generate(ast1);
      const cfg2 = this.cfgGeneratorService.generate(ast2);
      
      console.log('CFG 1 - Blocks:', cfg1.totalBlocks, 'Edges:', cfg1.totalEdges);
      console.log('CFG 2 - Blocks:', cfg2.totalBlocks, 'Edges:', cfg2.totalEdges);

      // Compare CFGs
      console.log('Comparing CFGs...');
      const comparisonResult = this.cfgComparator.compare(cfg1, cfg2);
      
      const cfgSimilarity = comparisonResult.similarity;
      console.log('CFG Similarity:', cfgSimilarity, '%');
      console.log('Details:', comparisonResult.details);

      // Fetch existing scores to combine
      const existingResult = await this.analysisResultRepository.findById(analysisResultId);
      const existingScores = existingResult?.similarityScores || [];
      
      // Add CFG score to existing scores
      const combinedScores = [
        ...existingScores,
        {
          level: SimilarityLevel.CFG,
          score: cfgSimilarity,
          details: comparisonResult.details,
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
        : cfgSimilarity;

      // Determine final verdict (threshold: 70%)
      const plagiarismDetected = overallSimilarity >= 70;

      // Update analysis result
      console.log('Updating analysis result...');
      const updatedResult = await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.COMPLETED,
        similarityScores: combinedScores,
        overallSimilarity: overallSimilarity,
        cfgScore: cfgSimilarity,
        finalVerdict: plagiarismDetected,
        completedAt: new Date(),
      });

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      console.log('=== CFG COMPARISON COMPLETE ===');
      console.log('Final Similarity:', overallSimilarity, '%');
      console.log('Plagiarism Detected:', plagiarismDetected);

      return {
        analysisResultId: updatedResult.id,
        cfgSimilarity,
        status: AnalysisStatus.COMPLETED,
        details: comparisonResult.details,
      };
    } catch (error: any) {
      console.error('CFG Comparison Error:', error);
      
      // Update analysis result with error
      await this.analysisResultRepository.update(analysisResultId, {
        status: AnalysisStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      });

      throw error;
    }
  }
}
