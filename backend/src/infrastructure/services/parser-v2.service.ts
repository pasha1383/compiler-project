import { Injectable } from '@nestjs/common';
import { ILexerService } from '../../domain/services/lexer.service.interface';
import { Token, TokenType } from '../../domain/entities/token.entity';
import {
  AST,
  ASTNode,
  ASTNodeType,
  ProgramNode,
  FunctionDeclarationNode,
  VariableDeclarationNode,
  BlockNode,
  IfStatementNode,
  ForLoopNode,
  WhileLoopNode,
  DoWhileLoopNode,
  BinaryExpressionNode,
  CallExpressionNode,
  IdentifierNode,
  LiteralNode,
  ReturnStatementNode,
  ExpressionNode,
} from '../../domain/entities/ast-node.entity';

/**
 * Recursive Descent Parser
 * Builds a proper AST tree from tokens
 */
@Injectable()
export class ParserService {
  private tokens: Token[] = [];
  private current = 0;

  /**
   * Parse tokens into AST
   */
  parse(tokens: Token[], language: string): AST {
    // Filter out whitespace and comments
    this.tokens = tokens.filter(
      t => t.type !== TokenType.WHITESPACE && t.type !== TokenType.COMMENT
    );
    this.current = 0;

    const body: ASTNode[] = [];

    // Parse program body
    while (!this.isAtEnd()) {
      try {
        const stmt = this.parseDeclaration();
        if (stmt) {
          body.push(stmt);
        }
      } catch (error) {
        // Error recovery: skip to next statement
        console.warn('Parse error, attempting recovery:', error);
        this.recoverFromError();
      }
    }

    const root: ProgramNode = {
      type: ASTNodeType.PROGRAM,
      line: 1,
      column: 1,
      children: body,
      body,
    };

    return {
      root,
      language,
      nodeCount: this.countNodes(root),
      maxDepth: this.calculateDepth(root),
    };
  }

  /**
   * Parse a declaration (function, variable, etc.)
   */
  private parseDeclaration(): ASTNode | null {
    if (this.isAtEnd()) return null;

    // Function declaration
    if (this.checkKeyword('function')) {
      return this.parseFunctionDeclaration();
    }

    // Variable declaration
    if (this.checkKeyword('var') || this.checkKeyword('let') || this.checkKeyword('const')) {
      return this.parseVariableDeclaration();
    }

    // Statement
    return this.parseStatement();
  }

  /**
   * Parse function declaration
   * function name(params) { body }
   */
  private parseFunctionDeclaration(): FunctionDeclarationNode {
    const startToken = this.consumeKeyword('function');
    
    const name = this.consume(TokenType.IDENTIFIER, 'Expected function name').value;
    
    this.consumePunctuation('(');
    
    const params: string[] = [];
    if (!this.checkPunctuation(')')) {
      do {
        params.push(this.consume(TokenType.IDENTIFIER, 'Expected parameter name').value);
      } while (this.matchPunctuation(','));
    }
    
    this.consumePunctuation(')');
    
    const body = this.parseBlock();

    return {
      type: ASTNodeType.FUNCTION_DECLARATION,
      line: startToken.line,
      column: startToken.column,
      children: [body],
      name,
      params,
      body,
    };
  }

  /**
   * Parse variable declaration
   * var/let/const name [= value];
   */
  private parseVariableDeclaration(): VariableDeclarationNode {
    const startToken = this.advance(); // var, let, or const
    const kind = startToken.value as 'var' | 'let' | 'const';
    
    const name = this.consume(TokenType.IDENTIFIER, 'Expected variable name').value;
    
    let initializer: ExpressionNode | undefined;
    if (this.matchOperator('=')) {
      initializer = this.parseExpression();
    }
    
    this.consumeSemicolon();

    return {
      type: ASTNodeType.VARIABLE_DECLARATION,
      line: startToken.line,
      column: startToken.column,
      children: initializer ? [initializer] : [],
      kind,
      name,
      initializer,
    };
  }

  /**
   * Parse a statement
   */
  private parseStatement(): ASTNode | null {
    if (this.isAtEnd()) return null;

    // Block
    if (this.checkPunctuation('{')) {
      return this.parseBlock();
    }

    // If statement
    if (this.checkKeyword('if')) {
      return this.parseIfStatement();
    }

    // For loop
    if (this.checkKeyword('for')) {
      return this.parseForLoop();
    }

    // While loop
    if (this.checkKeyword('while')) {
      return this.parseWhileLoop();
    }

    // Do-while loop
    if (this.checkKeyword('do')) {
      return this.parseDoWhileLoop();
    }

    // Return statement
    if (this.checkKeyword('return')) {
      return this.parseReturnStatement();
    }

    // Expression statement
    const expr = this.parseExpression();
    this.consumeSemicolon();
    
    return {
      type: ASTNodeType.EXPRESSION_STATEMENT,
      line: expr.line,
      column: expr.column,
      children: [expr],
      expression: expr,
    };
  }

  /**
   * Parse block: { statements }
   */
  private parseBlock(): BlockNode {
    const startToken = this.consumePunctuation('{');
    
    const statements: ASTNode[] = [];
    
    while (!this.checkPunctuation('}') && !this.isAtEnd()) {
      try {
        const stmt = this.parseDeclaration();
        if (stmt) {
          statements.push(stmt);
        }
      } catch (error) {
        console.warn('Error in block, recovering:', error);
        this.recoverFromError();
      }
    }
    
    this.consumePunctuation('}');

    return {
      type: ASTNodeType.BLOCK,
      line: startToken.line,
      column: startToken.column,
      children: statements,
      statements,
    };
  }

  /**
   * Parse if statement: if (condition) { then } [else { else }]
   */
  private parseIfStatement(): IfStatementNode {
    const startToken = this.consumeKeyword('if');
    
    this.consumePunctuation('(');
    const condition = this.parseExpression();
    this.consumePunctuation(')');
    
    const thenBlock = this.checkPunctuation('{') ? this.parseBlock() : this.wrapInBlock(this.parseStatement());
    
    let elseBlock: BlockNode | undefined;
    if (this.matchKeyword('else')) {
      if (this.checkKeyword('if')) {
        // else if
        elseBlock = this.wrapInBlock(this.parseIfStatement());
      } else {
        elseBlock = this.checkPunctuation('{') ? this.parseBlock() : this.wrapInBlock(this.parseStatement());
      }
    }

    const children: ASTNode[] = [condition, thenBlock];
    if (elseBlock) children.push(elseBlock);

    return {
      type: ASTNodeType.IF_STATEMENT,
      line: startToken.line,
      column: startToken.column,
      children,
      condition,
      thenBlock,
      elseBlock,
    };
  }

  /**
   * Parse for loop: for (init; condition; update) { body }
   */
  private parseForLoop(): ForLoopNode {
    const startToken = this.consumeKeyword('for');
    
    this.consumePunctuation('(');
    
    // Init - can be variable declaration or expression
    let init: ASTNode | undefined;
    if (!this.checkPunctuation(';')) {
      if (this.checkKeyword('var') || this.checkKeyword('let') || this.checkKeyword('const')) {
        init = this.parseVariableDeclaration();
        // VariableDeclaration already consumes semicolon, so we skip it here
      } else {
        init = this.parseExpression();
        this.consumePunctuation(';');
      }
    } else {
      this.consumePunctuation(';');
    }
    
    // Condition
    let condition: ExpressionNode | undefined;
    if (!this.checkPunctuation(';')) {
      condition = this.parseExpression();
    }
    this.consumePunctuation(';');
    
    // Update
    let update: ExpressionNode | undefined;
    if (!this.checkPunctuation(')')) {
      update = this.parseExpression();
    }
    this.consumePunctuation(')');
    
    const body = this.checkPunctuation('{') ? this.parseBlock() : this.wrapInBlock(this.parseStatement());

    const children: ASTNode[] = [body];
    if (init) children.unshift(init);
    if (condition) children.unshift(condition);
    if (update) children.push(update);

    return {
      type: ASTNodeType.FOR_LOOP,
      line: startToken.line,
      column: startToken.column,
      children,
      init,
      condition,
      update,
      body,
    };
  }

  /**
   * Parse while loop: while (condition) { body }
   */
  private parseWhileLoop(): WhileLoopNode {
    const startToken = this.consumeKeyword('while');
    
    this.consumePunctuation('(');
    const condition = this.parseExpression();
    this.consumePunctuation(')');
    
    const body = this.checkPunctuation('{') ? this.parseBlock() : this.wrapInBlock(this.parseStatement());

    return {
      type: ASTNodeType.WHILE_LOOP,
      line: startToken.line,
      column: startToken.column,
      children: [condition, body],
      condition,
      body,
    };
  }

  /**
   * Parse do-while loop: do { body } while (condition);
   */
  private parseDoWhileLoop(): DoWhileLoopNode {
    const startToken = this.consumeKeyword('do');
    
    const body = this.checkPunctuation('{') ? this.parseBlock() : this.wrapInBlock(this.parseStatement());
    
    this.consumeKeyword('while');
    this.consumePunctuation('(');
    const condition = this.parseExpression();
    this.consumePunctuation(')');
    this.consumeSemicolon();

    return {
      type: ASTNodeType.DO_WHILE_LOOP,
      line: startToken.line,
      column: startToken.column,
      children: [body, condition],
      condition,
      body,
    };
  }

  /**
   * Parse return statement: return [expression];
   */
  private parseReturnStatement(): ReturnStatementNode {
    const startToken = this.consumeKeyword('return');
    
    let argument: ExpressionNode | undefined;
    if (!this.checkPunctuation(';') && !this.isAtEnd()) {
      argument = this.parseExpression();
    }
    
    this.consumeSemicolon();

    return {
      type: ASTNodeType.RETURN_STATEMENT,
      line: startToken.line,
      column: startToken.column,
      children: argument ? [argument] : [],
      argument,
    };
  }

  /**
   * Parse expression
   */
  private parseExpression(): ExpressionNode {
    return this.parseAssignment();
  }

  /**
   * Parse assignment expression
   */
  private parseAssignment(): ExpressionNode {
    let expr = this.parseEquality();

    if (this.matchOperator('=') || this.matchOperator('+=') || 
        this.matchOperator('-=') || this.matchOperator('*=') || 
        this.matchOperator('/=')) {
      const operator = this.previous().value;
      const right = this.parseAssignment();
      
      // Create assignment node if left side is identifier or member
      if (expr.type === ASTNodeType.IDENTIFIER || expr.type === ASTNodeType.MEMBER_EXPRESSION) {
        return {
          type: ASTNodeType.ASSIGNMENT,
          line: expr.line,
          column: expr.column,
          children: [expr, right],
          left: expr,
          operator,
          right,
        } as any;
      }
    }

    return expr;
  }

  /**
   * Parse equality expression (==, !=, ===, !==)
   */
  private parseEquality(): ExpressionNode {
    let expr = this.parseComparison();

    while (this.matchOperator('==', '!=', '===', '!==')) {
      const operator = this.previous().value;
      const right = this.parseComparison();
      expr = this.createBinaryExpression(expr, operator, right);
    }

    return expr;
  }

  /**
   * Parse comparison expression (<, >, <=, >=)
   */
  private parseComparison(): ExpressionNode {
    let expr = this.parseAddition();

    while (this.matchOperator('<', '>', '<=', '>=')) {
      const operator = this.previous().value;
      const right = this.parseAddition();
      expr = this.createBinaryExpression(expr, operator, right);
    }

    return expr;
  }

  /**
   * Parse addition/subtraction
   */
  private parseAddition(): ExpressionNode {
    let expr = this.parseMultiplication();

    while (this.matchOperator('+', '-')) {
      const operator = this.previous().value;
      const right = this.parseMultiplication();
      expr = this.createBinaryExpression(expr, operator, right);
    }

    return expr;
  }

  /**
   * Parse multiplication/division/modulo
   */
  private parseMultiplication(): ExpressionNode {
    let expr = this.parseUnary();

    while (this.matchOperator('*', '/', '%')) {
      const operator = this.previous().value;
      const right = this.parseUnary();
      expr = this.createBinaryExpression(expr, operator, right);
    }

    return expr;
  }

  /**
   * Parse unary expression (!, -, ++, --)
   */
  private parseUnary(): ExpressionNode {
    if (this.matchOperator('!', '-', '++', '--')) {
      const operator = this.previous().value;
      const operand = this.parseUnary();
      return {
        type: ASTNodeType.UNARY_EXPRESSION,
        line: operand.line,
        column: operand.column,
        children: [operand],
        operator,
        operand,
        prefix: true,
      };
    }

    return this.parseCall();
  }

  /**
   * Parse function call
   */
  private parseCall(): ExpressionNode {
    let expr = this.parsePrimary();

    while (this.matchPunctuation('(')) {
      const args: ExpressionNode[] = [];
      
      if (!this.checkPunctuation(')')) {
        do {
          args.push(this.parseExpression());
        } while (this.matchPunctuation(','));
      }
      
      this.consumePunctuation(')');

      // Convert identifier to call expression
      if (expr.type === ASTNodeType.IDENTIFIER) {
        expr = {
          type: ASTNodeType.CALL_EXPRESSION,
          line: expr.line,
          column: expr.column,
          children: args,
          callee: (expr as IdentifierNode).name,
          arguments: args,
        };
      }
    }

    return expr;
  }

  /**
   * Parse primary expression (literals, identifiers, parenthesized)
   */
  private parsePrimary(): ExpressionNode {
    // Literal
    if (this.match(TokenType.LITERAL)) {
      const token = this.previous();
      return {
        type: ASTNodeType.LITERAL,
        line: token.line,
        column: token.column,
        children: [],
        value: this.parseLiteralValue(token.value),
        raw: token.value,
      };
    }

    // Identifier
    if (this.match(TokenType.IDENTIFIER)) {
      const token = this.previous();
      return {
        type: ASTNodeType.IDENTIFIER,
        line: token.line,
        column: token.column,
        children: [],
        name: token.value,
      };
    }

    // Parenthesized expression
    if (this.matchPunctuation('(')) {
      const expr = this.parseExpression();
      this.consumePunctuation(')');
      return expr;
    }

    // Unknown - create error node
    const token = this.advance();
    return {
      type: ASTNodeType.IDENTIFIER,
      line: token.line,
      column: token.column,
      children: [],
      name: 'unknown',
    };
  }

  /**
   * Helper: Create binary expression node
   */
  private createBinaryExpression(left: ExpressionNode, operator: string, right: ExpressionNode): BinaryExpressionNode {
    return {
      type: ASTNodeType.BINARY_EXPRESSION,
      line: left.line,
      column: left.column,
      children: [left, right],
      operator,
      left,
      right,
    };
  }

  /**
   * Helper: Parse literal value
   */
  private parseLiteralValue(value: string): string | number | boolean | null {
    // Try to parse as number
    if (/^\d+\.?\d*$/.test(value)) {
      return parseFloat(value);
    }
    
    // Boolean
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    
    // String (remove quotes)
    if ((value.startsWith('"') && value.endsWith('"')) || 
        (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }
    
    return value;
  }

  /**
   * Helper: Wrap a single statement in a block
   */
  private wrapInBlock(statement: ASTNode | null): BlockNode {
    if (!statement) {
      return {
        type: ASTNodeType.BLOCK,
        line: 0,
        column: 0,
        children: [],
        statements: [],
      };
    }
    
    return {
      type: ASTNodeType.BLOCK,
      line: statement.line,
      column: statement.column,
      children: [statement],
      statements: [statement],
    };
  }

  /**
   * Error recovery: skip to next semicolon or closing brace
   */
  private recoverFromError(): void {
    while (!this.isAtEnd()) {
      const token = this.peek();
      
      // Skip until we find a statement boundary
      if (token.type === TokenType.PUNCTUATION && 
          (token.value === ';' || token.value === '}' || token.value === '{')) {
        if (token.value === ';') {
          this.advance(); // consume semicolon
        }
        return;
      }
      
      this.advance();
    }
  }

  // ===== Token Helper Methods =====

  private isAtEnd(): boolean {
    return this.current >= this.tokens.length;
  }

  private peek(): Token {
    return this.tokens[this.current] || { type: TokenType.IDENTIFIER, value: '', line: 0, column: 0 };
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private check(type: TokenType): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private checkKeyword(keyword: string): boolean {
    const token = this.peek();
    return token.type === TokenType.KEYWORD && token.value === keyword;
  }

  private checkPunctuation(punct: string): boolean {
    const token = this.peek();
    return token.type === TokenType.PUNCTUATION && token.value === punct;
  }

  private match(...types: TokenType[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private matchKeyword(...keywords: string[]): boolean {
    for (const keyword of keywords) {
      if (this.checkKeyword(keyword)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private matchPunctuation(...puncts: string[]): boolean {
    for (const punct of puncts) {
      if (this.checkPunctuation(punct)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private matchOperator(...ops: string[]): boolean {
    const token = this.peek();
    if (token.type === TokenType.OPERATOR && ops.includes(token.value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private consume(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    throw new Error(`${message} at line ${this.peek().line}`);
  }

  private consumeKeyword(keyword: string): Token {
    if (this.checkKeyword(keyword)) return this.advance();
    throw new Error(`Expected '${keyword}' at line ${this.peek().line}`);
  }

  private consumePunctuation(punct: string): Token {
    if (this.checkPunctuation(punct)) return this.advance();
    throw new Error(`Expected '${punct}' at line ${this.peek().line}`);
  }

  private consumeSemicolon(): void {
    if (this.checkPunctuation(';')) {
      this.advance();
    }
    // Allow automatic semicolon insertion - don't throw error
  }

  // ===== Utility Methods =====

  private countNodes(node: ASTNode): number {
    let count = 1;
    for (const child of node.children) {
      count += this.countNodes(child);
    }
    return count;
  }

  private calculateDepth(node: ASTNode, currentDepth = 1): number {
    if (node.children.length === 0) return currentDepth;
    
    let maxDepth = currentDepth;
    for (const child of node.children) {
      const childDepth = this.calculateDepth(child, currentDepth + 1);
      maxDepth = Math.max(maxDepth, childDepth);
    }
    return maxDepth;
  }
}
