import { Injectable } from '@nestjs/common';
import {
  ControlFlowGraph,
  BasicBlock,
  ControlFlowEdge,
  EdgeType,
  ProgramCFG,
} from '../../domain/entities/cfg.entity';
import {
  ASTNode,
  ASTNodeType,
  ProgramNode,
  FunctionDeclarationNode,
  BlockNode,
  IfStatementNode,
  ForLoopNode,
  WhileLoopNode,
  DoWhileLoopNode,
  ReturnStatementNode,
  ASTGuards,
} from '../../domain/entities/ast-node.entity';

/**
 * CFG Generator Service
 * Transforms AST into Control Flow Graph
 */
@Injectable()
export class CfgGeneratorService {
  private blockCounter = 0;
  private currentFunction: string | null = null;

  /**
   * Generate CFG from AST
   */
  generate(ast: any): ProgramCFG {
    this.blockCounter = 0;
    
    const program = ast.root as ProgramNode;
    const functions = new Map<string, ControlFlowGraph>();
    
    // Generate CFG for main program flow
    const mainFlow = this.generateFunctionCFG(program.body, 'main');
    
    // Generate CFG for each function
    for (const node of program.body) {
      if (ASTGuards.isFunctionDeclaration(node)) {
        const func = node as FunctionDeclarationNode;
        const funcCFG = this.generateFunctionCFG(
          func.body.statements,
          func.name
        );
        functions.set(func.name, funcCFG);
      }
    }

    // Calculate totals
    let totalBlocks = mainFlow.blocks.size;
    let totalEdges = mainFlow.edges.length;
    
    for (const cfg of functions.values()) {
      totalBlocks += cfg.blocks.size;
      totalEdges += cfg.edges.length;
    }

    return {
      functions,
      mainFlow,
      language: ast.language,
      totalBlocks,
      totalEdges,
    };
  }

  /**
   * Generate CFG for a function or block
   */
  private generateFunctionCFG(statements: ASTNode[], functionName: string): ControlFlowGraph {
    this.currentFunction = functionName;
    
    const blocks = new Map<string, BasicBlock>();
    const edges: ControlFlowEdge[] = []
    
    // Create entry block
    const entryBlock = this.createBlock('entry', [], true, false);
    blocks.set(entryBlock.id, entryBlock);
    
    // Create exit block
    const exitBlock = this.createBlock('exit', [], false, true);
    blocks.set(exitBlock.id, exitBlock);
    
    let currentBlock = entryBlock;
    
    // Process each statement
    for (const stmt of statements) {
      const result = this.processStatement(stmt, currentBlock, exitBlock, blocks);
      currentBlock = result.lastBlock;
      edges.push(...result.edges);
    }
    
    // Connect last block to exit if not already connected
    if (currentBlock.id !== exitBlock.id && !this.hasEdgeTo(edges, currentBlock.id, exitBlock.id)) {
      edges.push({
        from: currentBlock.id,
        to: exitBlock.id,
        type: EdgeType.SEQUENTIAL,
      });
    }

    return {
      blocks,
      edges,
      entryBlockId: entryBlock.id,
      exitBlockIds: [exitBlock.id],
      functionName,
    };
  }

  /**
   * Process a single statement and generate CFG nodes/edges
   */
  private processStatement(
    stmt: ASTNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];

    switch (stmt.type) {
      case ASTNodeType.IF_STATEMENT:
        return this.processIfStatement(stmt as IfStatementNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.FOR_LOOP:
        return this.processForLoop(stmt as ForLoopNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.WHILE_LOOP:
        return this.processWhileLoop(stmt as WhileLoopNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.DO_WHILE_LOOP:
        return this.processDoWhileLoop(stmt as DoWhileLoopNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.RETURN_STATEMENT:
        return this.processReturnStatement(stmt as ReturnStatementNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.BLOCK:
        return this.processBlock(stmt as BlockNode, currentBlock, exitBlock, blocks);
      
      case ASTNodeType.FUNCTION_DECLARATION:
        // Skip function declarations in main flow (handled separately)
        return { lastBlock: currentBlock, edges };
      
      default:
        // Regular statement - add to current block
        currentBlock.statements.push(this.statementToString(stmt));
        currentBlock.astNodes.push(stmt);
        return { lastBlock: currentBlock, edges };
    }
  }

  /**
   * Process if statement
   */
  private processIfStatement(
    ifStmt: IfStatementNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    
    // Create condition block
    const conditionBlock = this.createBlock(
      'if_cond',
      [`if (${this.expressionToString(ifStmt.condition)})`],
      false,
      false
    );
    blocks.set(conditionBlock.id, conditionBlock);
    
    // Connect current to condition
    edges.push({
      from: currentBlock.id,
      to: conditionBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Process then block
    const thenResult = this.processBlock(ifStmt.thenBlock, conditionBlock, exitBlock, blocks);
    edges.push({
      from: conditionBlock.id,
      to: thenResult.firstBlock.id,
      type: EdgeType.CONDITIONAL_TRUE,
      label: 'true',
    });
    
    // Process else block if exists
    let elseLastBlock: BasicBlock | null = null;
    if (ifStmt.elseBlock) {
      const elseResult = this.processBlock(ifStmt.elseBlock, conditionBlock, exitBlock, blocks);
      edges.push({
        from: conditionBlock.id,
        to: elseResult.firstBlock.id,
        type: EdgeType.CONDITIONAL_FALSE,
        label: 'false',
      });
      elseLastBlock = elseResult.lastBlock;
    }
    
    // Create merge block
    const mergeBlock = this.createBlock('if_merge', [], false, false);
    blocks.set(mergeBlock.id, mergeBlock);
    
    // Connect then branch to merge
    edges.push({
      from: thenResult.lastBlock.id,
      to: mergeBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Connect else branch to merge (if exists)
    if (elseLastBlock) {
      edges.push({
        from: elseLastBlock.id,
        to: mergeBlock.id,
        type: EdgeType.SEQUENTIAL,
      });
    } else {
      // No else - connect condition directly to merge for false branch
      edges.push({
        from: conditionBlock.id,
        to: mergeBlock.id,
        type: EdgeType.CONDITIONAL_FALSE,
        label: 'false',
      });
    }
    
    return { lastBlock: mergeBlock, edges };
  }

  /**
   * Process for loop
   */
  private processForLoop(
    forLoop: ForLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    
    // Create init block
    const initBlock = this.createBlock(
      'for_init',
      forLoop.init ? [this.statementToString(forLoop.init)] : [],
      false,
      false
    );
    blocks.set(initBlock.id, initBlock);
    edges.push({
      from: currentBlock.id,
      to: initBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Create condition block
    const condBlock = this.createBlock(
      'for_cond',
      forLoop.condition ? [`condition: ${this.expressionToString(forLoop.condition)}`] : [],
      false,
      false
    );
    blocks.set(condBlock.id, condBlock);
    edges.push({
      from: initBlock.id,
      to: condBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Process body
    const bodyResult = this.processBlock(forLoop.body, condBlock, exitBlock, blocks);
    edges.push({
      from: condBlock.id,
      to: bodyResult.firstBlock.id,
      type: EdgeType.CONDITIONAL_TRUE,
      label: 'loop',
    });
    
    // Create update block
    const updateBlock = this.createBlock(
      'for_update',
      forLoop.update ? [this.expressionToString(forLoop.update)] : [],
      false,
      false
    );
    blocks.set(updateBlock.id, updateBlock);
    edges.push({
      from: bodyResult.lastBlock.id,
      to: updateBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    edges.push({
      from: updateBlock.id,
      to: condBlock.id,
      type: EdgeType.LOOP_ENTRY,
    });
    
    // Create exit block for loop
    const loopExitBlock = this.createBlock('for_exit', [], false, false);
    blocks.set(loopExitBlock.id, loopExitBlock);
    edges.push({
      from: condBlock.id,
      to: loopExitBlock.id,
      type: EdgeType.LOOP_EXIT,
      label: 'exit',
    });
    
    return { lastBlock: loopExitBlock, edges };
  }

  /**
   * Process while loop
   */
  private processWhileLoop(
    whileLoop: WhileLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    
    // Create condition block
    const condBlock = this.createBlock(
      'while_cond',
      [`while (${this.expressionToString(whileLoop.condition)})`],
      false,
      false
    );
    blocks.set(condBlock.id, condBlock);
    edges.push({
      from: currentBlock.id,
      to: condBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Process body
    const bodyResult = this.processBlock(whileLoop.body, condBlock, exitBlock, blocks);
    edges.push({
      from: condBlock.id,
      to: bodyResult.firstBlock.id,
      type: EdgeType.CONDITIONAL_TRUE,
      label: 'loop',
    });
    
    // Loop back to condition
    edges.push({
      from: bodyResult.lastBlock.id,
      to: condBlock.id,
      type: EdgeType.LOOP_ENTRY,
    });
    
    // Create exit block
    const loopExitBlock = this.createBlock('while_exit', [], false, false);
    blocks.set(loopExitBlock.id, loopExitBlock);
    edges.push({
      from: condBlock.id,
      to: loopExitBlock.id,
      type: EdgeType.LOOP_EXIT,
      label: 'exit',
    });
    
    return { lastBlock: loopExitBlock, edges };
  }

  /**
   * Process do-while loop
   */
  private processDoWhileLoop(
    doWhileLoop: DoWhileLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    
    // Process body first
    const bodyResult = this.processBlock(doWhileLoop.body, currentBlock, exitBlock, blocks);
    
    // Create condition block
    const condBlock = this.createBlock(
      'dowhile_cond',
      [`while (${this.expressionToString(doWhileLoop.condition)})`],
      false,
      false
    );
    blocks.set(condBlock.id, condBlock);
    edges.push({
      from: bodyResult.lastBlock.id,
      to: condBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    // Loop back to body
    edges.push({
      from: condBlock.id,
      to: bodyResult.firstBlock.id,
      type: EdgeType.CONDITIONAL_TRUE,
      label: 'continue',
    });
    
    // Create exit block
    const loopExitBlock = this.createBlock('dowhile_exit', [], false, false);
    blocks.set(loopExitBlock.id, loopExitBlock);
    edges.push({
      from: condBlock.id,
      to: loopExitBlock.id,
      type: EdgeType.CONDITIONAL_FALSE,
      label: 'exit',
    });
    
    return { lastBlock: loopExitBlock, edges };
  }

  /**
   * Process return statement
   */
  private processReturnStatement(
    returnStmt: ReturnStatementNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    
    const returnBlock = this.createBlock(
      'return',
      returnStmt.argument ? [`return ${this.expressionToString(returnStmt.argument)}`] : ['return'],
      false,
      false
    );
    blocks.set(returnBlock.id, returnBlock);
    
    edges.push({
      from: currentBlock.id,
      to: returnBlock.id,
      type: EdgeType.SEQUENTIAL,
    });
    
    edges.push({
      from: returnBlock.id,
      to: exitBlock.id,
      type: EdgeType.RETURN,
    });
    
    // Return a dummy block since this path ends
    const dummyBlock = this.createBlock('after_return', [], false, false);
    blocks.set(dummyBlock.id, dummyBlock);
    
    return { lastBlock: dummyBlock, edges };
  }

  /**
   * Process block statement
   */
  private processBlock(
    block: BlockNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    blocks: Map<string, BasicBlock>
  ): { firstBlock: BasicBlock; lastBlock: BasicBlock; edges: ControlFlowEdge[] } {
    const edges: ControlFlowEdge[] = [];
    let blockEntry = currentBlock;
    
    // Create a new block for this block statement
    if (block.statements.length > 0) {
      const newBlock = this.createBlock('block', [], false, false);
      blocks.set(newBlock.id, newBlock);
      edges.push({
        from: currentBlock.id,
        to: newBlock.id,
        type: EdgeType.SEQUENTIAL,
      });
      blockEntry = newBlock;
    }
    
    let lastBlock = blockEntry;
    
    // Process each statement in the block
    for (const stmt of block.statements) {
      const result = this.processStatement(stmt, lastBlock, exitBlock, blocks);
      lastBlock = result.lastBlock;
      edges.push(...result.edges);
    }
    
    return { firstBlock: blockEntry, lastBlock, edges };
  }

  /**
   * Create a basic block
   */
  private createBlock(
    label: string,
    statements: string[],
    isEntry: boolean,
    isExit: boolean
  ): BasicBlock {
    const id = `${label}_${++this.blockCounter}`;
    return {
      id,
      label,
      statements,
      astNodes: [],
      isEntry,
      isExit,
      lineStart: 0,
      lineEnd: 0,
    };
  }

  /**
   * Convert statement to string representation
   */
  private statementToString(stmt: ASTNode): string {
    switch (stmt.type) {
      case ASTNodeType.VARIABLE_DECLARATION:
        return 'var_decl';
      case ASTNodeType.ASSIGNMENT:
        return 'assignment';
      case ASTNodeType.EXPRESSION_STATEMENT:
        return 'expression';
      case ASTNodeType.RETURN_STATEMENT:
        return 'return';
      default:
        return stmt.type;
    }
  }

  /**
   * Convert expression to string representation
   */
  private expressionToString(expr: any): string {
    if (!expr) return '';
    
    switch (expr.type) {
      case ASTNodeType.IDENTIFIER:
        return 'id';
      case ASTNodeType.LITERAL:
        return 'lit';
      case ASTNodeType.BINARY_EXPRESSION:
        return `bin_op_${expr.operator}`;
      case ASTNodeType.CALL_EXPRESSION:
        return `call`;
      default:
        return 'expr';
    }
  }

  /**
   * Check if edge already exists
   */
  private hasEdgeTo(edges: ControlFlowEdge[], from: string, to: string): boolean {
    return edges.some(e => e.from === from && e.to === to);
  }
}
