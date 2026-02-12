import { Injectable } from '@nestjs/common';
import {
  AST,
  ASTNode,
  ASTNodeType,
  ASTComparisonResult,
  FunctionDeclarationNode,
  VariableDeclarationNode,
  IfStatementNode,
  ForLoopNode,
  WhileLoopNode,
  BinaryExpressionNode,
  CallExpressionNode,
  IdentifierNode,
  ASTGuards,
} from '../../domain/entities/ast-node.entity';

/**
 * AST Comparator - Performs structural comparison of Abstract Syntax Trees
 * 
 * Algorithm:
 * 1. Normalize identifiers (replace all names with placeholders)
 * 2. Recursively compare node structures
 * 3. Calculate similarity score based on structural matches
 */
@Injectable()
export class AstComparator {
  
  /**
   * Compare two ASTs and return structural similarity score
   */
  compare(ast1: AST, ast2: AST): ASTComparisonResult {
    console.log('=== AST COMPARATOR START ===');
    console.log('AST 1 nodes:', ast1.nodeCount, 'language:', ast1.language);
    console.log('AST 2 nodes:', ast2.nodeCount, 'language:', ast2.language);
    
    // Normalize both ASTs (replace identifiers with placeholders)
    console.log('Normalizing ASTs...');
    const normalizedAst1 = this.normalizeAST(ast1);
    const normalizedAst2 = this.normalizeAST(ast2);
    console.log('Normalization complete');

    // Count total nodes
    const totalNodes1 = normalizedAst1.nodeCount;
    const totalNodes2 = normalizedAst2.nodeCount;
    const maxNodes = Math.max(totalNodes1, totalNodes2);
    
    console.log('Total nodes - AST1:', totalNodes1, 'AST2:', totalNodes2, 'Max:', maxNodes);

    // Perform structural comparison
    console.log('Comparing root nodes...');
    const matchResult = this.compareNodes(
      normalizedAst1.root,
      normalizedAst2.root
    );
    
    console.log('Comparison complete. Matches:', matchResult.matches, 'Details:', matchResult.details.length);

    // Calculate normalized similarity (0.0 to 1.0)
    let similarity: number;
    if (maxNodes === 0) {
      console.log('Both ASTs empty, similarity = 1.0');
      similarity = 1.0; // Both empty = identical
    } else {
      similarity = matchResult.matches / maxNodes;
      console.log(`Similarity calculation: ${matchResult.matches} / ${maxNodes} = ${similarity}`);
    }

    const result = {
      similarity: Math.round(similarity * 100) / 100,
      matchedNodes: matchResult.matches,
      totalNodes: maxNodes,
      details: `Matched ${matchResult.matches}/${maxNodes} nodes. ${matchResult.details.slice(0, 3).join(', ')}${matchResult.details.length > 3 ? '...' : ''}`,
    };
    
    console.log('=== AST COMPARATOR END ===');
    console.log('Final similarity (0-1):', result.similarity);
    
    return result;
  }

  /**
   * Recursively compare two nodes and count structural matches
   */
  private compareNodes(node1: ASTNode, node2: ASTNode, depth = 0): { matches: number; details: string[] } {
    const indent = '  '.repeat(depth);
    let matches = 0;
    const details: string[] = [];

    // Check if node types match
    if (node1.type !== node2.type) {
      // Structural mismatch - return 0 for this branch
      console.log(`${indent}❌ Type mismatch: ${node1.type} vs ${node2.type}`);
      return { matches: 0, details: [`Type mismatch: ${node1.type} vs ${node2.type}`] };
    }

    // Types match - count this node
    matches += 1;
    console.log(`${indent}✓ ${node1.type} matches`);

    // Compare based on specific node type for additional structure validation
    const structureMatch = this.compareNodeStructure(node1, node2);
    if (!structureMatch.valid) {
      details.push(structureMatch.message);
      console.log(`${indent}⚠️  Structure issue: ${structureMatch.message}`);
    }

    // Recursively compare children
    const children1 = this.getNodeChildren(node1);
    const children2 = this.getNodeChildren(node2);

    const maxChildren = Math.max(children1.length, children2.length);
    
    if (maxChildren > 0) {
      console.log(`${indent}  Comparing ${children1.length} vs ${children2.length} children`);
    }
    
    for (let i = 0; i < maxChildren; i++) {
      const child1 = children1[i];
      const child2 = children2[i];

      if (child1 && child2) {
        const childResult = this.compareNodes(child1, child2, depth + 1);
        matches += childResult.matches;
        details.push(...childResult.details);
      } else if (child1 || child2) {
        // One has child, other doesn't - structural difference
        details.push(`Child count mismatch at ${node1.type}`);
        console.log(`${indent}  ❌ Child ${i} mismatch at ${node1.type}`);
      }
    }

    return { matches, details };
  }

  /**
   * Compare specific node structures for additional validation
   */
  private compareNodeStructure(node1: ASTNode, node2: ASTNode): { valid: boolean; message: string } {
    switch (node1.type) {
      case ASTNodeType.BINARY_EXPRESSION: {
        const be1 = node1 as BinaryExpressionNode;
        const be2 = node2 as BinaryExpressionNode;
        if (be1.operator !== be2.operator) {
          return { valid: false, message: `Operator mismatch: ${be1.operator} vs ${be2.operator}` };
        }
        return { valid: true, message: '' };
      }

      case ASTNodeType.CALL_EXPRESSION: {
        const ce1 = node1 as CallExpressionNode;
        const ce2 = node2 as CallExpressionNode;
        // Compare argument count (structure, not actual names)
        if (ce1.arguments.length !== ce2.arguments.length) {
          return { 
            valid: false, 
            message: `Argument count mismatch: ${ce1.arguments.length} vs ${ce2.arguments.length}` 
          };
        }
        return { valid: true, message: '' };
      }

      default:
        return { valid: true, message: '' };
    }
  }

  /**
   * Get children of a node (handles different node types)
   */
  private getNodeChildren(node: ASTNode): ASTNode[] {
    // First try the children array
    if (node.children && node.children.length > 0) {
      return node.children;
    }

    // Otherwise extract based on node type
    switch (node.type) {
      case ASTNodeType.PROGRAM:
        return (node as any).body || [];
      
      case ASTNodeType.FUNCTION_DECLARATION:
        const func = node as FunctionDeclarationNode;
        return func.body ? [func.body] : [];
      
      case ASTNodeType.BLOCK:
        return (node as any).statements || [];
      
      case ASTNodeType.IF_STATEMENT:
        const ifStmt = node as IfStatementNode;
        const ifChildren: ASTNode[] = [ifStmt.condition, ifStmt.thenBlock];
        if (ifStmt.elseBlock) ifChildren.push(ifStmt.elseBlock);
        return ifChildren;
      
      case ASTNodeType.FOR_LOOP:
        const forLoop = node as ForLoopNode;
        const forChildren: ASTNode[] = [];
        if (forLoop.init) forChildren.push(forLoop.init);
        if (forLoop.condition) forChildren.push(forLoop.condition);
        if (forLoop.update) forChildren.push(forLoop.update);
        if (forLoop.body) forChildren.push(forLoop.body);
        return forChildren;
      
      case ASTNodeType.WHILE_LOOP:
      case ASTNodeType.DO_WHILE_LOOP:
        const whileLoop = node as WhileLoopNode;
        return whileLoop.body ? [whileLoop.condition, whileLoop.body] : [];
      
      case ASTNodeType.BINARY_EXPRESSION:
        const binExpr = node as BinaryExpressionNode;
        return [binExpr.left, binExpr.right];
      
      case ASTNodeType.CALL_EXPRESSION:
        const callExpr = node as CallExpressionNode;
        return callExpr.arguments;
      
      case ASTNodeType.RETURN_STATEMENT:
        const retStmt = node as any;
        return retStmt.argument ? [retStmt.argument] : [];
      
      case ASTNodeType.VARIABLE_DECLARATION:
        const varDecl = node as VariableDeclarationNode;
        return varDecl.initializer ? [varDecl.initializer] : [];
      
      default:
        return [];
    }
  }

  /**
   * Normalize AST by replacing identifiers with placeholders
   */
  private normalizeAST(ast: AST): AST {
    let idCounter = 0;
    const identifierMap = new Map<string, string>();

    const normalizeNode = (node: ASTNode): ASTNode => {
      // Create a copy of the node
      const normalized = { ...node };

      // Normalize based on node type
      switch (node.type) {
        case ASTNodeType.IDENTIFIER:
          const ident = node as IdentifierNode;
          if (!identifierMap.has(ident.name)) {
            identifierMap.set(ident.name, `ID_${idCounter++}`);
          }
          (normalized as IdentifierNode).name = identifierMap.get(ident.name)!;
          break;

        case ASTNodeType.FUNCTION_DECLARATION:
          const func = node as FunctionDeclarationNode;
          // Normalize function name
          if (!identifierMap.has(func.name)) {
            identifierMap.set(func.name, `FUNC_${idCounter++}`);
          }
          (normalized as FunctionDeclarationNode).name = identifierMap.get(func.name)!;
          // Normalize parameters
          (normalized as FunctionDeclarationNode).params = func.params.map(() => `PARAM_${idCounter++}`);
          // Normalize body
          if (func.body) {
            (normalized as FunctionDeclarationNode).body = normalizeNode(func.body) as any;
          }
          break;

        case ASTNodeType.VARIABLE_DECLARATION:
          const varDecl = node as VariableDeclarationNode;
          if (!identifierMap.has(varDecl.name)) {
            identifierMap.set(varDecl.name, `VAR_${idCounter++}`);
          }
          (normalized as VariableDeclarationNode).name = identifierMap.get(varDecl.name)!;
          if (varDecl.initializer) {
            (normalized as VariableDeclarationNode).initializer = normalizeNode(varDecl.initializer) as any;
          }
          break;

        case ASTNodeType.CALL_EXPRESSION:
          const call = node as CallExpressionNode;
          // Normalize callee name
          if (!identifierMap.has(call.callee)) {
            identifierMap.set(call.callee, `CALL_${idCounter++}`);
          }
          (normalized as CallExpressionNode).callee = identifierMap.get(call.callee)!;
          // Normalize arguments
          (normalized as CallExpressionNode).arguments = call.arguments.map(arg => normalizeNode(arg) as any);
          break;

        case ASTNodeType.BINARY_EXPRESSION:
          const binExpr = node as BinaryExpressionNode;
          (normalized as BinaryExpressionNode).left = normalizeNode(binExpr.left) as any;
          (normalized as BinaryExpressionNode).right = normalizeNode(binExpr.right) as any;
          break;

        case ASTNodeType.IF_STATEMENT:
          const ifStmt = node as IfStatementNode;
          (normalized as IfStatementNode).condition = normalizeNode(ifStmt.condition) as any;
          (normalized as IfStatementNode).thenBlock = normalizeNode(ifStmt.thenBlock) as any;
          if (ifStmt.elseBlock) {
            (normalized as IfStatementNode).elseBlock = normalizeNode(ifStmt.elseBlock) as any;
          }
          break;

        case ASTNodeType.FOR_LOOP:
          const forLoop = node as ForLoopNode;
          if (forLoop.init) {
            (normalized as ForLoopNode).init = normalizeNode(forLoop.init) as any;
          }
          if (forLoop.condition) {
            (normalized as ForLoopNode).condition = normalizeNode(forLoop.condition) as any;
          }
          if (forLoop.update) {
            (normalized as ForLoopNode).update = normalizeNode(forLoop.update) as any;
          }
          (normalized as ForLoopNode).body = normalizeNode(forLoop.body) as any;
          break;

        case ASTNodeType.WHILE_LOOP:
        case ASTNodeType.DO_WHILE_LOOP:
          const whileLoop = node as WhileLoopNode;
          (normalized as WhileLoopNode).condition = normalizeNode(whileLoop.condition) as any;
          (normalized as WhileLoopNode).body = normalizeNode(whileLoop.body) as any;
          break;

        case ASTNodeType.BLOCK:
          const block = node as any;
          (normalized as any).statements = block.statements.map((stmt: ASTNode) => normalizeNode(stmt));
          break;

        case ASTNodeType.PROGRAM:
          const prog = node as any;
          (normalized as any).body = prog.body.map((stmt: ASTNode) => normalizeNode(stmt));
          break;

        default:
          // For other node types, just normalize children
          if (node.children) {
            normalized.children = node.children.map(child => normalizeNode(child));
          }
          break;
      }

      return normalized;
    };

    const normalizedRoot = normalizeNode(ast.root) as any;

    return {
      root: normalizedRoot,
      language: ast.language,
      nodeCount: this.countNodes(normalizedRoot),
      maxDepth: this.calculateDepth(normalizedRoot),
    };
  }

  /**
   * Count total nodes in AST
   */
  private countNodes(node: ASTNode): number {
    let count = 1;
    const children = this.getNodeChildren(node);
    for (const child of children) {
      count += this.countNodes(child);
    }
    return count;
  }

  /**
   * Calculate maximum depth of AST
   */
  private calculateDepth(node: ASTNode, currentDepth = 1): number {
    const children = this.getNodeChildren(node);
    if (children.length === 0) {
      return currentDepth;
    }
    
    let maxDepth = currentDepth;
    for (const child of children) {
      const childDepth = this.calculateDepth(child, currentDepth + 1);
      maxDepth = Math.max(maxDepth, childDepth);
    }
    return maxDepth;
  }
}
