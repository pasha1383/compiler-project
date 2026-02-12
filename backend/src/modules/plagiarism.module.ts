import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Submission } from '../domain/entities/submission-typeorm.entity';
import { AnalysisResultTypeOrm } from '../domain/entities/analysis-result-typeorm.entity';
import { SubmissionRepository } from '../infrastructure/adapters/repositories/submission.repository';
import { AnalysisResultRepository } from '../infrastructure/adapters/repositories/analysis-result.repository';
import { SubmissionController } from '../infrastructure/adapters/controllers/submission.controller';
import { PlagiarismController } from '../infrastructure/adapters/controllers/plagiarism.controller';
import { TokenAnalysisController } from '../infrastructure/adapters/controllers/token-analysis.controller';
import { ASTAnalysisController } from '../infrastructure/adapters/controllers/ast-analysis.controller';
import { CFGAnalysisController } from '../infrastructure/adapters/controllers/cfg-analysis.controller';
import { SubmissionUseCase } from '../application/use-cases/submission.use-case';
import { PlagiarismDetectionUseCase } from '../application/use-cases/plagiarism-detection.use-case';
import { CompareAllUseCase } from '../application/use-cases/compare-all.use-case';
import { CompareTokensUseCase } from '../application/use-cases/compare-tokens.use-case';
import { CompareASTUseCaseV2 } from '../application/use-cases/compare-ast-v2.use-case';
import { CompareASTRobustUseCase } from '../application/use-cases/compare-ast-robust.use-case';
import { CompareCFGUseCase } from '../application/use-cases/compare-cfg.use-case';
import { GetSubmissionHistoryUseCase } from '../application/use-cases/get-submission-history.use-case';
import { LexerService } from '../infrastructure/services/lexer.service';
import { ParserService as OldParserService } from '../infrastructure/services/parser.service';
import { ParserService as ParserServiceV2 } from '../infrastructure/services/parser-v2.service';
import { AstComparator } from '../infrastructure/services/ast-comparator.service';
import { CfgGeneratorService, CfgComparatorService } from '../domain/cfg';
import { RobustParserService } from '../domain/ast/parser.service';
import { RobustAstComparatorService } from '../domain/ast/ast-comparator.service';
import { SUBMISSION_REPOSITORY } from '../domain/repositories/submission.repository.interface';
import { ANALYSIS_RESULT_REPOSITORY } from '../domain/repositories/analysis-result.repository.interface';
import { LEXER_SERVICE } from '../domain/services/lexer.service.interface';
import { PARSER_SERVICE } from '../domain/services/parser.service.interface';

@Module({
  imports: [TypeOrmModule.forFeature([Submission, AnalysisResultTypeOrm])],
  controllers: [
    SubmissionController, 
    PlagiarismController, 
    TokenAnalysisController, 
    ASTAnalysisController,
    CFGAnalysisController,
  ],
  providers: [
    {
      provide: SUBMISSION_REPOSITORY,
      useClass: SubmissionRepository,
    },
    {
      provide: ANALYSIS_RESULT_REPOSITORY,
      useClass: AnalysisResultRepository,
    },
    {
      provide: LEXER_SERVICE,
      useClass: LexerService,
    },
    {
      provide: PARSER_SERVICE,
      useClass: OldParserService,
    },
    // V2 AST Analysis Services
    ParserServiceV2,
    AstComparator,
    // CFG Analysis Services (Phase 3)
    CfgGeneratorService,
    CfgComparatorService,
    // Robust AST Services (Phase 2)
    RobustParserService,
    RobustAstComparatorService,
    // Use Cases
    SubmissionUseCase,
    PlagiarismDetectionUseCase,
    CompareTokensUseCase,
    CompareASTUseCaseV2,
    CompareASTRobustUseCase,
    CompareCFGUseCase,
    GetSubmissionHistoryUseCase,
    CompareAllUseCase,
  ],
})
export class PlagiarismModule {}
