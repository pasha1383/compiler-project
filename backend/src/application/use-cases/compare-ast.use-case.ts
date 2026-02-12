import { Injectable, Inject } from '@nestjs/common';
import { IParserService, PARSER_SERVICE } from '../../domain/services/parser.service.interface';
import { ILexerService, LEXER_SERVICE } from '../../domain/services/lexer.service.interface';
import { ISubmissionRepository, SUBMISSION_REPOSITORY } from '../../domain/repositories/submission.repository.interface';
import { IAnalysisResultRepository, ANALYSIS_RESULT_REPOSITORY } from '../../domain/repositories/analysis-result.repository.interface';
import { AnalysisResult, AnalysisStatus, SimilarityLevel } from '../../domain/entities/submission.entity';
import { AST, ASTNode, ASTNodeType, TreeEditDistanceResult } from '../../domain/entities/ast.entity';

export interface CompareASTInput {
  submissionId1: string;
  submissionId2: string;
}

export interface CompareASTOutput {
  analysisResultId: string;
  astSimilarity: number;
  status: AnalysisStatus;
  treeDistance: number;
}

@Injectable()
export class CompareASTUseCase {
  constructor(
    @Inject(LEXER_SERVICE)
    private readonly lexerService: ILexerService,
    @Inject(PARSER_SERVICE)
    private readonly parserService: IParserService,
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
    @Inject(ANALYSIS_RESULT_REPOSITORY)
    private readonly analysisResultRepository: IAnalysisResultRepository,
  ) {}

  async execute(input: CompareASTInput): Promise<CompareASTOutput> {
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

    console.log('=== AST COMPARISON DEBUG ===');
    console.log('Submission 1 length:', submission1.content.length);
    console.log('Submission 2 length:', submission2.content.length);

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

      // Parse to AST
      const ast1 = this.parserService.parse(tokenized1.tokens, submission1.language);
      const ast2 = this.parserService.parse(tokenized2.tokens, submission2.language);

      console.log('AST 1 node count:', ast1.nodeCount);
      console.log('AST 2 node count:', ast2.nodeCount);

      // Normalize identifiers for structural comparison
      const normalizedAst1 = this.parserService.normalizeIdentifiers(ast1);
      const normalizedAst2 = this.parserService.normalizeIdentifiers(ast2);

      // Calculate Tree Edit Distance
      const treeEditResult = this.calculateTreeEditDistance(normalizedAst1.root, normalizedAst2.root);

      // Convert distance to similarity (0-100)
      const maxNodes = Math.max(ast1.nodeCount, ast2.nodeCount);
      const astSimilarity = maxNodes > 0 
        ? Math.max(0, (1 - treeEditResult.distance / maxNodes) * 100)
        : 100;

      console.log('Tree Edit Distance:', treeEditResult.distance);
      console.log('Max nodes:', maxNodes);
      console.log('AST Similarity:', astSimilarity);
      console.log('========================');

      // Update analysis result with AST score
      const astScoreValue = Math.round(astSimilarity * 100) / 100;
      const updatedResult = await this.analysisResultRepository.update(analysisResult.id, {
        status: AnalysisStatus.COMPLETED,
        similarityScores: [
          {
            level: SimilarityLevel.AST,
            score: astScoreValue,
            details: `Tree Edit Distance: ${treeEditResult.distance}, Nodes: ${ast1.nodeCount} vs ${ast2.nodeCount}`,
          },
        ],
        overallSimilarity: astScoreValue,
        astScore: astScoreValue,
        completedAt: new Date(),
      });

      if (!updatedResult) {
        throw new Error('Failed to update analysis result');
      }

      return {
        analysisResultId: updatedResult.id,
        astSimilarity: Math.round(astSimilarity * 100) / 100,
        status: AnalysisStatus.COMPLETED,
        treeDistance: treeEditResult.distance,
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
   * Calculate Tree Edit Distance using Zhang-Shasha algorithm
   * This calculates the minimum number of insertions, deletions, and substitutions
   * needed to transform tree1 into tree2
   */
  private calculateTreeEditDistance(root1: ASTNode, root2: ASTNode): TreeEditDistanceResult {
    // Get post-order traversal of both trees
    const nodes1 = this.postOrderTraversal(root1);
    const nodes2 = this.postOrderTraversal(root2);

    const n = nodes1.length;
    const m = nodes2.length;

    // Create distance matrix
    const distance: number[][] = Array(n + 1).fill(null).map(() => Array(m + 1).fill(0));

    // Initialize base cases
    for (let i = 0; i <= n; i++) {
      distance[i][0] = i; // Delete all nodes from tree1
    }
    for (let j = 0; j <= m; j++) {
      distance[0][j] = j; // Insert all nodes from tree2
    }

    // Fill the matrix using dynamic programming
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        const node1 = nodes1[i - 1];
        const node2 = nodes2[j - 1];

        // Cost of operations
        const deleteCost = distance[i - 1][j] + 1;
        const insertCost = distance[i][j - 1] + 1;
        
        // Cost of substitution (0 if same type, 1 if different)
        const substitutionCost = this.nodesAreEquivalent(node1, node2) ? 0 : 1;
        const replaceCost = distance[i - 1][j - 1] + substitutionCost;

        distance[i][j] = Math.min(deleteCost, insertCost, replaceCost);
      }
    }

    // Traceback to get operations (optional, for debugging)
    const operations = this.tracebackOperations(distance, nodes1, nodes2);

    return {
      distance: distance[n][m],
      operations,
    };
  }

  /**
   * Get post-order traversal of the tree
   */
  private postOrderTraversal(root: ASTNode): ASTNode[] {
    const result: ASTNode[] = [];
    
    const traverse = (node: ASTNode) => {
      // Visit children first
      for (const child of node.children) {
        traverse(child);
      }
      // Then visit node
      result.push(node);
    };

    traverse(root);
    return result;
  }

  /**
   * Check if two nodes are structurally equivalent
   * Ignores identifier names (already normalized) and literal values
   */
  private nodesAreEquivalent(node1: ASTNode, node2: ASTNode): boolean {
    // Must be same type
    if (node1.type !== node2.type) {
      return false;
    }

    // For operators, must be same operator
    if (node1.type === ASTNodeType.BINARY_EXPR) {
      return node1.operator === node2.operator;
    }

    // For control structures, same structure is enough
    if ([ASTNodeType.IF_STMT, ASTNodeType.LOOP_STMT, ASTNodeType.FUNCTION_DEF].includes(node1.type)) {
      return true;
    }

    // For other nodes, type equality is sufficient
    return true;
  }

  /**
   * Traceback through the distance matrix to get edit operations
   */
  private tracebackOperations(
    distance: number[][], 
    nodes1: ASTNode[], 
    nodes2: ASTNode[]
  ): any[] {
    const operations: any[] = [];
    let i = nodes1.length;
    let j = nodes2.length;

    while (i > 0 || j > 0) {
      if (i === 0) {
        operations.push({ type: 'insert', node: nodes2[j - 1] });
        j--;
      } else if (j === 0) {
        operations.push({ type: 'delete', node: nodes1[i - 1] });
        i--;
      } else {
        const node1 = nodes1[i - 1];
        const node2 = nodes2[j - 1];
        const substitutionCost = this.nodesAreEquivalent(node1, node2) ? 0 : 1;

        if (distance[i][j] === distance[i - 1][j - 1] + substitutionCost) {
          if (substitutionCost > 0) {
            operations.push({ type: 'replace', from: node1, to: node2 });
          }
          i--;
          j--;
        } else if (distance[i][j] === distance[i - 1][j] + 1) {
          operations.push({ type: 'delete', node: node1 });
          i--;
        } else {
          operations.push({ type: 'insert', node: node2 });
          j--;
        }
      }
    }

    return operations.reverse();
  }
}
