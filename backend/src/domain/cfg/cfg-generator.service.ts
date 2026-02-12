import { Injectable } from '@nestjs/common';
import {
  ASTNode,
  ASTNodeType,
  AST,
  ProgramNode,
  FunctionDeclarationNode,
  BlockNode,
  IfStatementNode,
  ForLoopNode,
  WhileLoopNode,
  DoWhileLoopNode,
  ReturnStatementNode,
  ExpressionNode,
} from '../entities/ast-node.entity';
import {
  BasicBlock,
  CfgEdge,
  ControlFlowGraph,
  ProgramCFG,
  BlockType,
  EdgeLabel,
} from './cfg-models';

/**
 * CFG Generator Service
 * 
 * Transforms AST into Control Flow Graph.
 * 
 * Traversal Logic:
 * - Sequential Stmts: Group consecutive non-control statements into STATEMENT_GROUP blocks
 * - If-Statement: Create CONDITION block with TRUE/FALSE edges
 * - While/For Loop: Create LOOP_HEADER with BACK edges
 */
@Injectable()
export class CfgGeneratorService {
  private blockCounter = 0;

  /**
   * Generate CFG from AST
   */
  generate(ast: AST): ProgramCFG {
    this.blockCounter = 0;
    
    const programCfg = new ProgramCFG();
    programCfg.language = ast.language;
    
    // Generate CFG for main program flow
    const program = ast.root as ProgramNode;
    programCfg.mainFlow = this.generateFunctionCFG(
      program.body,
      'main'
    );
    
    // Generate CFG for each function
    for (const node of program.body) {
      if (node.type === ASTNodeType.FUNCTION_DECLARATION) {
        const func = node as FunctionDeclarationNode;
        const funcCFG = this.generateFunctionCFG(
          func.body.statements,
          func.name || 'anonymous'
        );
        programCfg.addFunction(func.name || 'anonymous', funcCFG);
      }
    }
    
    return programCfg;
  }

  /**
   * Generate CFG for a function or block of statements
   */
  private generateFunctionCFG(
    statements: ASTNode[],
    functionName: string
  ): ControlFlowGraph {
    const cfg = new ControlFlowGraph();
    
    // Create entry block
    const entryBlock = this.createBlock(BlockType.ENTRY);
    cfg.addBlock(entryBlock);
    cfg.entryBlockId = entryBlock.id;
    
    // Create exit block
    const exitBlock = this.createBlock(BlockType.EXIT);
    cfg.addBlock(exitBlock);
    cfg.exitBlockIds.push(exitBlock.id);
    
    // Process statements starting from entry
    const result = this.processStatements(statements, entryBlock, exitBlock, cfg);
    
    // Connect the last block to exit if not already connected
    if (result.lastBlock && result.lastBlock.id !== exitBlock.id) {
      cfg.addEdge(new CfgEdge(result.lastBlock.id, exitBlock.id, EdgeLabel.NORMAL));
    }
    
    return cfg;
  }

  /**
   * Process a list of statements
   */
  private processStatements(
    statements: ASTNode[],
    entryBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    let currentBlock = entryBlock;
    let currentStatementGroup: BasicBlock | null = null;
    
    for (const stmt of statements) {
      // Check if this is a control statement
      if (this.isControlStatement(stmt)) {
        // Flush any pending statement group
        if (currentStatementGroup && !currentStatementGroup.isEmpty()) {
          cfg.addBlock(currentStatementGroup);
          cfg.addEdge(new CfgEdge(currentBlock.id, currentStatementGroup.id, EdgeLabel.NORMAL));
          currentBlock = currentStatementGroup;
          currentStatementGroup = null;
        }
        
        // Process the control statement
        const result = this.processControlStatement(stmt, currentBlock, exitBlock, cfg);
        currentBlock = result.lastBlock;
      } else if (stmt.type === ASTNodeType.RETURN_STATEMENT) {
        // Flush any pending statement group
        if (currentStatementGroup && !currentStatementGroup.isEmpty()) {
          cfg.addBlock(currentStatementGroup);
          cfg.addEdge(new CfgEdge(currentBlock.id, currentStatementGroup.id, EdgeLabel.NORMAL));
          currentBlock = currentStatementGroup;
          currentStatementGroup = null;
        }
        
        // Process return statement
        const result = this.processReturnStatement(stmt as ReturnStatementNode, currentBlock, exitBlock, cfg);
        currentBlock = result.lastBlock;
      } else {
        // Regular statement - add to current statement group
        if (!currentStatementGroup) {
          currentStatementGroup = this.createBlock(BlockType.STATEMENT_GROUP);
        }
        currentStatementGroup.addStatement(stmt);
      }
    }
    
    // Flush any remaining statement group
    if (currentStatementGroup && !currentStatementGroup.isEmpty()) {
      cfg.addBlock(currentStatementGroup);
      cfg.addEdge(new CfgEdge(currentBlock.id, currentStatementGroup.id, EdgeLabel.NORMAL));
      currentBlock = currentStatementGroup;
    }
    
    return { lastBlock: currentBlock };
  }

  /**
   * Check if a statement is a control structure
   */
  private isControlStatement(stmt: ASTNode): boolean {
    return (
      stmt.type === ASTNodeType.IF_STATEMENT ||
      stmt.type === ASTNodeType.FOR_LOOP ||
      stmt.type === ASTNodeType.WHILE_LOOP ||
      stmt.type === ASTNodeType.DO_WHILE_LOOP
    );
  }

  /**
   * Process a control statement
   */
  private processControlStatement(
    stmt: ASTNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    switch (stmt.type) {
      case ASTNodeType.IF_STATEMENT:
        return this.processIfStatement(stmt as IfStatementNode, currentBlock, exitBlock, cfg);
      case ASTNodeType.WHILE_LOOP:
        return this.processWhileLoop(stmt as WhileLoopNode, currentBlock, exitBlock, cfg);
      case ASTNodeType.FOR_LOOP:
        return this.processForLoop(stmt as ForLoopNode, currentBlock, exitBlock, cfg);
      case ASTNodeType.DO_WHILE_LOOP:
        return this.processDoWhileLoop(stmt as DoWhileLoopNode, currentBlock, exitBlock, cfg);
      default:
        return { lastBlock: currentBlock };
    }
  }

  /**
   * Process if statement
   * 
   * Creates:
   * - CONDITION block
   * - TRUE edge -> Then branch
   * - FALSE edge -> Else branch (or merge block)
   * - Merge block where both branches converge
   */
  private processIfStatement(
    ifStmt: IfStatementNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    // Create condition block
    const conditionBlock = this.createBlock(BlockType.CONDITION);
    conditionBlock.addStatement(ifStmt.condition);
    cfg.addBlock(conditionBlock);
    
    // Connect current block to condition
    cfg.addEdge(new CfgEdge(currentBlock.id, conditionBlock.id, EdgeLabel.NORMAL));
    
    // Process then branch
    let thenLastBlock: BasicBlock;
    if (ifStmt.thenBlock && ifStmt.thenBlock.statements.length > 0) {
      const thenResult = this.processStatements(ifStmt.thenBlock.statements, conditionBlock, exitBlock, cfg);
      thenLastBlock = thenResult.lastBlock;
    } else {
      thenLastBlock = conditionBlock;
    }
    
    // Process else branch if exists
    let elseLastBlock: BasicBlock | null = null;
    if (ifStmt.elseBlock && ifStmt.elseBlock.statements.length > 0) {
      const elseResult = this.processStatements(ifStmt.elseBlock.statements, conditionBlock, exitBlock, cfg);
      elseLastBlock = elseResult.lastBlock;
    }
    
    // Create merge block
    const mergeBlock = this.createBlock(BlockType.STATEMENT_GROUP);
    cfg.addBlock(mergeBlock);
    
    // Add TRUE edge from condition to then branch
    const thenFirstBlock = thenLastBlock === conditionBlock 
      ? mergeBlock 
      : this.getFirstNonEntryBlockAfter(conditionBlock, cfg);
    cfg.addEdge(new CfgEdge(conditionBlock.id, thenFirstBlock.id, EdgeLabel.TRUE));
    
    if (elseLastBlock) {
      // Add FALSE edge from condition to else branch
      const elseFirstBlock = this.getFirstNonEntryBlockAfter(conditionBlock, cfg, false);
      cfg.addEdge(new CfgEdge(conditionBlock.id, elseFirstBlock.id, EdgeLabel.FALSE));
      
      // Connect branches to merge
      if (thenLastBlock !== conditionBlock) {
        cfg.addEdge(new CfgEdge(thenLastBlock.id, mergeBlock.id, EdgeLabel.NORMAL));
      }
      cfg.addEdge(new CfgEdge(elseLastBlock.id, mergeBlock.id, EdgeLabel.NORMAL));
    } else {
      // No else - connect condition directly to merge for false branch
      cfg.addEdge(new CfgEdge(conditionBlock.id, mergeBlock.id, EdgeLabel.FALSE));
      
      // Connect then branch to merge (if it has statements)
      if (thenLastBlock !== conditionBlock) {
        cfg.addEdge(new CfgEdge(thenLastBlock.id, mergeBlock.id, EdgeLabel.NORMAL));
      }
    }
    
    return { lastBlock: mergeBlock };
  }

  /**
   * Process while loop
   * 
   * Creates:
   * - LOOP_HEADER block (condition)
   * - TRUE edge -> Loop body
   * - FALSE edge -> Exit loop
   * - BACK edge from body back to header
   */
  private processWhileLoop(
    whileStmt: WhileLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    // Create loop header (condition block)
    const loopHeader = this.createBlock(BlockType.LOOP_HEADER);
    loopHeader.addStatement(whileStmt.condition);
    cfg.addBlock(loopHeader);
    
    // Connect current block to loop header
    cfg.addEdge(new CfgEdge(currentBlock.id, loopHeader.id, EdgeLabel.NORMAL));
    
    // Create exit block
    const loopExitBlock = this.createBlock(BlockType.STATEMENT_GROUP);
    cfg.addBlock(loopExitBlock);
    
    // Process loop body
    if (whileStmt.body && whileStmt.body.statements.length > 0) {
      const bodyResult = this.processStatements(whileStmt.body.statements, loopHeader, exitBlock, cfg);
      
      // Get the first block of the body (after loop header)
      const bodyFirstBlock = this.getFirstNonEntryBlockAfter(loopHeader, cfg);
      cfg.addEdge(new CfgEdge(loopHeader.id, bodyFirstBlock.id, EdgeLabel.TRUE));
      
      // Add BACK edge from body back to header
      cfg.addEdge(new CfgEdge(bodyResult.lastBlock.id, loopHeader.id, EdgeLabel.BACK));
    } else {
      // Empty body - just connect header directly to exit
      cfg.addEdge(new CfgEdge(loopHeader.id, loopExitBlock.id, EdgeLabel.TRUE));
    }
    
    // Add FALSE edge from header to exit
    cfg.addEdge(new CfgEdge(loopHeader.id, loopExitBlock.id, EdgeLabel.FALSE));
    
    return { lastBlock: loopExitBlock };
  }

  /**
   * Process for loop
   * Similar to while loop structure
   */
  private processForLoop(
    forStmt: ForLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    // For loop is treated similarly to while loop
    // In a full implementation, we'd handle init, condition, update separately
    const loopHeader = this.createBlock(BlockType.LOOP_HEADER);
    if (forStmt.condition) {
      loopHeader.addStatement(forStmt.condition);
    }
    cfg.addBlock(loopHeader);
    
    cfg.addEdge(new CfgEdge(currentBlock.id, loopHeader.id, EdgeLabel.NORMAL));
    
    const loopExitBlock = this.createBlock(BlockType.STATEMENT_GROUP);
    cfg.addBlock(loopExitBlock);
    
    if (forStmt.body && forStmt.body.statements.length > 0) {
      const bodyResult = this.processStatements(forStmt.body.statements, loopHeader, exitBlock, cfg);
      const bodyFirstBlock = this.getFirstNonEntryBlockAfter(loopHeader, cfg);
      cfg.addEdge(new CfgEdge(loopHeader.id, bodyFirstBlock.id, EdgeLabel.TRUE));
      cfg.addEdge(new CfgEdge(bodyResult.lastBlock.id, loopHeader.id, EdgeLabel.BACK));
    } else {
      cfg.addEdge(new CfgEdge(loopHeader.id, loopExitBlock.id, EdgeLabel.TRUE));
    }
    
    cfg.addEdge(new CfgEdge(loopHeader.id, loopExitBlock.id, EdgeLabel.FALSE));
    
    return { lastBlock: loopExitBlock };
  }

  /**
   * Process do-while loop
   * 
   * Creates:
   * - Body block(s) first
   * - LOOP_HEADER block (condition) after body
   * - TRUE edge -> Back to body
   * - FALSE edge -> Exit loop
   */
  private processDoWhileLoop(
    doWhileStmt: DoWhileLoopNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    // Process body first
    let bodyLastBlock = currentBlock;
    if (doWhileStmt.body && doWhileStmt.body.statements.length > 0) {
      const bodyResult = this.processStatements(doWhileStmt.body.statements, currentBlock, exitBlock, cfg);
      bodyLastBlock = bodyResult.lastBlock;
    }
    
    // Create loop header (condition block)
    const loopHeader = this.createBlock(BlockType.LOOP_HEADER);
    loopHeader.addStatement(doWhileStmt.condition);
    cfg.addBlock(loopHeader);
    
    // Connect body to loop header
    cfg.addEdge(new CfgEdge(bodyLastBlock.id, loopHeader.id, EdgeLabel.NORMAL));
    
    // Create exit block
    const loopExitBlock = this.createBlock(BlockType.STATEMENT_GROUP);
    cfg.addBlock(loopExitBlock);
    
    // Get first block of body for back edge
    const bodyFirstBlock = doWhileStmt.body && doWhileStmt.body.statements.length > 0
      ? this.getFirstNonEntryBlockAfter(currentBlock, cfg)
      : loopHeader;
    
    // Add TRUE edge (back to body)
    cfg.addEdge(new CfgEdge(loopHeader.id, bodyFirstBlock.id, EdgeLabel.TRUE));
    
    // Add FALSE edge from header to exit
    cfg.addEdge(new CfgEdge(loopHeader.id, loopExitBlock.id, EdgeLabel.FALSE));
    
    return { lastBlock: loopExitBlock };
  }

  /**
   * Process return statement
   */
  private processReturnStatement(
    returnStmt: ReturnStatementNode,
    currentBlock: BasicBlock,
    exitBlock: BasicBlock,
    cfg: ControlFlowGraph
  ): { lastBlock: BasicBlock } {
    // Create return block
    const returnBlock = this.createBlock(BlockType.RETURN);
    returnBlock.addStatement(returnStmt);
    cfg.addBlock(returnBlock);
    
    // Connect current block to return block
    cfg.addEdge(new CfgEdge(currentBlock.id, returnBlock.id, EdgeLabel.NORMAL));
    
    // Connect return block to exit
    cfg.addEdge(new CfgEdge(returnBlock.id, exitBlock.id, EdgeLabel.NORMAL));
    
    return { lastBlock: returnBlock };
  }

  /**
   * Helper method to get the first non-entry block after a given block
   */
  private getFirstNonEntryBlockAfter(block: BasicBlock, cfg: ControlFlowGraph, isTrueBranch: boolean = true): BasicBlock {
    const outgoingEdges = cfg.getOutgoingEdges(block.id);
    
    if (outgoingEdges.length > 0) {
      // Look for NORMAL edge first
      const normalEdge = outgoingEdges.find(e => e.label === EdgeLabel.NORMAL);
      if (normalEdge) {
        const targetBlock = cfg.getBlock(normalEdge.target);
        if (targetBlock) {
          return targetBlock;
        }
      }
      
      // If looking for true/false branch specifically
      const targetLabel = isTrueBranch ? EdgeLabel.TRUE : EdgeLabel.FALSE;
      const branchEdge = outgoingEdges.find(e => e.label === targetLabel);
      if (branchEdge) {
        const targetBlock = cfg.getBlock(branchEdge.target);
        if (targetBlock) {
          return targetBlock;
        }
      }
    }
    
    return block;
  }

  /**
   * Create a new basic block with unique ID
   */
  private createBlock(type: BlockType): BasicBlock {
    const id = `${type}_${++this.blockCounter}`;
    return new BasicBlock(id, type);
  }
}
