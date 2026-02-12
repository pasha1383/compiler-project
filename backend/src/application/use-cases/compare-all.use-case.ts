import { Injectable, Inject } from '@nestjs/common';
import {
  ILexerService,
  LEXER_SERVICE,
} from '../../domain/services/lexer.service.interface';
import {
  ISubmissionRepository,
  SUBMISSION_REPOSITORY,
} from '../../domain/repositories/submission.repository.interface';
import {
  IAnalysisResultRepository,
  ANALYSIS_RESULT_REPOSITORY,
} from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import {
  RobustParserService,
} from '../../domain/ast/parser.service';
import {
  RobustAstComparatorService,
} from '../../domain/ast/ast-comparator.service';
import {
  CfgGeneratorService,
  CfgComparatorService,
} from '../../domain/cfg';
import { AST } from '../../domain/ast/ast-nodes.model';

export interface CompareAllInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareAllOutput {
  analysisResultId: string;
  similarityScores: any[];
  overallSimilarity: number;
  finalVerdict: boolean;
  status: AnalysisStatus;
  details: string;
}

@Injectable()
export class CompareAllUseCase {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    private readonly parserService: RobustParserService,
    private readonly astComparator: RobustAstComparatorService,
    private readonly cfgGeneratorService: CfgGeneratorService,
    private readonly cfgComparatorService: CfgComparatorService,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareAllInput): Promise<CompareAllOutput> {
    console.log('=== COMPARE ALL USE CASE START ===');
    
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

    // Create analysis result
    const analysisResult = await this.analysisResultRepository.create({
      submissionId1: input.submissionId1,
      submissionId2: input.submissionId2,
      status: AnalysisStatus.PROCESSING,
      similarityScores: [],
      overallSimilarity: 0,
    });

    try {
      const similarityScores: any[] = [];
      let totalWeightedScore = 0;
      let totalWeight = 0;

      // 1. TOKEN COMPARISON
      console.log('Starting Token comparison...');
      const tokenized1 = this.lexerService.tokenize(submission1.content, submission1.language);
      const tokenized2 = this.lexerService.tokenize(submission2.content, submission2.language);
      
      console.log('Tokens 1:', tokenized1.tokens.length);
      console.log('Tokens 2:', tokenized2.tokens.length);

      const tokenSimilarity = Math.min(
        100,
        Math.round(
          (Math.min(tokenized1.tokens.length, tokenized2.tokens.length) /
            Math.max(tokenized1.tokens.length, tokenized2.tokens.length)) *
            100
        )
      );

      similarityScores.push({
        level: SimilarityLevel.TOKEN,
        score: tokenSimilarity,
        details: `Token count similarity: ${tokenSimilarity}%`,
      });

      totalWeightedScore += tokenSimilarity * 0.3;
      totalWeight += 0.3;

      // 2. AST COMPARISON
      console.log('Starting AST comparison...');
      const ast1 = this.parserService.parse(tokenized1.tokens, submission1.language) as AST;
      const ast2 = this.parserService.parse(tokenized2.tokens, submission2.language) as AST;

      console.log('AST 1 - Total nodes:', ast1.totalNodes);
      console.log('AST 2 - Total nodes:', ast2.totalNodes);

      const astComparisonResult = this.astComparator.compare(ast1, ast2);
      const astSimilarity = astComparisonResult.similarity;

      similarityScores.push({
        level: SimilarityLevel.AST,
        score: astSimilarity,
        details: `Robust AST (LCS): ${astComparisonResult.details}`,
      });

      totalWeightedScore += astSimilarity * 0.4;
      totalWeight += 0.4;

      // 3. CFG COMPARISON
      console.log('Starting CFG comparison...');
      const cfg1 = this.cfgGeneratorService.generate(ast1 as any);
      const cfg2 = this.cfgGeneratorService.generate(ast2 as any);

      console.log('CFG 1 - Blocks:', cfg1.totalBlocks, 'Edges:', cfg1.totalEdges);
      console.log('CFG 2 - Blocks:', cfg2.totalBlocks, 'Edges:', cfg2.totalEdges);

      const cfgComparisonResult = this.cfgComparatorService.compare(cfg1, cfg2);
      const cfgSimilarity = cfgComparisonResult.similarity;

      similarityScores.push({
        level: SimilarityLevel.CFG,
        score: cfgSimilarity,
        details: `CFG Edge Hashing: ${cfgComparisonResult.details}`,
      });

      totalWeightedScore += cfgSimilarity * 0.3;
      totalWeight += 0.3;

      // 4. CALCULATE OVERALL SCORE
      const overallSimilarity = totalWeight > 0 
        ? Math.round(totalWeightedScore / totalWeight)
        : Math.round((tokenSimilarity + astSimilarity + cfgSimilarity) / 3);

      // 5. DETERMINE FINAL VERDICT
      const finalVerdict = overallSimilarity >= 70;

      console.log('Similarity Scores:');
      similarityScores.forEach(score => {
        console.log(`  ${score.level}: ${score.score}% - ${score.details}`);
      });
      console.log(`Overall Similarity: ${overallSimilarity}%`);
      console.log(`Final Verdict: ${finalVerdict ? 'Plagiarism Detected' : 'No Plagiarism'}`);

      // 6. UPDATE ANALYSIS RESULT
      const updatedResult = await this.analysisResultRepository.update(
        analysisResult.id,
        {
          status: AnalysisStatus.COMPLETED,
          similarityScores,
          overallSimilarity,
          astScore: astSimilarity,
          cfgScore: cfgSimilarity,
          finalVerdict,
          completedAt: new Date(),
        }
      );

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      console.log('=== COMPARE ALL USE CASE COMPLETE ===');

      return {
        analysisResultId: updatedResult.id,
        similarityScores,
        overallSimilarity,
        finalVerdict,
        status: AnalysisStatus.COMPLETED,
        details: `Token: ${tokenSimilarity}%, AST: ${astSimilarity}%, CFG: ${cfgSimilarity}%`,
      };
    } catch (error: any) {
      console.error('Compare All Error:', error);

      await this.analysisResultRepository.update(analysisResult.id, {
        status: AnalysisStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      });

      throw error;
    }
  }
}