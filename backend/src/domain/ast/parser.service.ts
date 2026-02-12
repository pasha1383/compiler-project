import { Injectable } from '@nestjs/common';
import {
  AST,
  ASTNode,
  ProgramNode,
  FunctionDeclarationNode,
  VariableDeclarationNode,
  ControlStructureNode,
  ControlType,
  BlockNode,
  ExpressionNode,
  ExpressionType,
  LiteralNode,
  IdentifierNode,
  ReturnStatementNode,
  UnknownNode,
  NodeType,
} from './ast-nodes.model';
import { Token, TokenType } from '../entities/token.entity';

/**
 * Recursive Descent Parser
 * Converts Token stream into AST with error recovery
 */
@Injectable()
export class RobustParserService {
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

    const program = new ProgramNode();

    while (!this.isAtEnd()) {
      try {
        const stmt = this.parseStatement();
        if (stmt && stmt.type !== NodeType.UNKNOWN) {
          program.body.push(stmt);
        }
      } catch (error) {
        console.warn('Parse error at line', this.peek().line, ':', error);
        this.recoverFromError();
      }
    }

    return {
      root: program,
      language,
      totalNodes: program.countNodes(),
    };
  }

  /**
   * Parse a statement
   */
  private parseStatement(): ASTNode | null {
    if (this.isAtEnd()) return null;

    const token = this.peek();

    try {
      // Function declaration
      if (this.checkKeyword('function')) {
        return this.parseFunctionDeclaration();
      }

      // Control structures
      if (this.checkKeyword('if')) {
        return this.parseIfStatement();
      }

      if (this.checkKeyword('for')) {
        return this.parseForLoop();
      }

      if (this.checkKeyword('while')) {
        return this.parseWhileLoop();
      }

      if (this.checkKeyword('do')) {
        return this.parseDoWhileLoop();
      }

      // Return statement
      if (this.checkKeyword('return')) {
        return this.parseReturnStatement();
      }

      // Block
      if (this.checkPunctuation('{')) {
        return this.parseBlock();
      }

      // Variable declaration
      if (this.isTypeKeyword(token.value) || this.checkKeyword('var') || 
          this.checkKeyword('let') || this.checkKeyword('const')) {
        return this.parseVariableDeclaration();
      }

      // Expression statement
      return this.parseExpressionStatement();

    } catch (error) {
      console.warn('Error parsing statement:', error);
      this.recoverFromError();
      return new UnknownNode('Parse error', token.line, token.column);
    }
  }

  /**
   * Parse function declaration
   */
  private parseFunctionDeclaration(): FunctionDeclarationNode {
    const startToken = this.consumeKeyword('function');
    const node = new FunctionDeclarationNode(startToken.line, startToken.column);

    // Function name (consumed but ignored in comparison)
    if (this.check(TokenType.IDENTIFIER)) {
      node.name = this.advance().value;
    }

    // Parameters
    this.consumePunctuation('(');
    if (!this.checkPunctuation(')')) {
      do {
        const param = this.parseParameter();
        if (param) node.parameters.push(param);
      } while (this.matchPunctuation(','));
    }
    this.consumePunctuation(')');

    // Return type (optional)
    if (this.checkPunctuation(':')) {
      this.advance();
      node.returnType = this.parseType();
    }

    // Body
    node.body = this.parseBlock();
    
    // Update children
    node.children = node.getChildren();

    return node;
  }

  /**
   * Parse parameter
   */
  private parseParameter(): VariableDeclarationNode | null {
    const token = this.peek();
    
    // Try to get type
    let varType = 'any';
    if (this.isTypeKeyword(token.value)) {
      varType = this.advance().value;
    }

    // Get name (but we ignore it in comparison)
    if (this.check(TokenType.IDENTIFIER)) {
      const name = this.advance().value;
      const param = new VariableDeclarationNode(token.line, token.column);
      param.name = name;
      param.variableType = varType;
      return param;
    }

    return null;
  }

  /**
   * Parse variable declaration
   */
  private parseVariableDeclaration(): VariableDeclarationNode {
    const startToken = this.peek();
    const node = new VariableDeclarationNode(startToken.line, startToken.column);

    // Check for const/let/var
    if (this.checkKeyword('const')) {
      node.isConstant = true;
      this.advance();
    } else if (this.checkKeyword('let') || this.checkKeyword('var')) {
      this.advance();
    }

    // Type (optional in many languages)
    if (this.isTypeKeyword(this.peek().value)) {
      node.variableType = this.advance().value;
    }

    // Variable name
    if (this.check(TokenType.IDENTIFIER)) {
      node.name = this.advance().value;
    }

    // Initializer
    if (this.matchOperator('=')) {
      node.initializer = this.parseExpression();
      node.children = node.getChildren();
    }

    this.consumeSemicolon();
    return node;
  }

  /**
   * Parse if statement
   */
  private parseIfStatement(): ControlStructureNode {
    const startToken = this.consumeKeyword('if');
    const node = new ControlStructureNode(ControlType.IF, startToken.line, startToken.column);

    this.consumePunctuation('(');
    node.condition = this.parseExpression();
    this.consumePunctuation(')');

    node.body = this.parseBlockOrStatement();

    // Else clause
    if (this.matchKeyword('else')) {
      if (this.checkKeyword('if')) {
        // else if - parse as nested if in else body
        node.elseBody = new BlockNode(startToken.line, startToken.column);
        node.elseBody.statements.push(this.parseIfStatement());
      } else {
        node.elseBody = this.parseBlockOrStatement();
      }
    }

    node.children = node.getChildren();
    return node;
  }

  /**
   * Parse for loop
   */
  private parseForLoop(): ControlStructureNode {
    const startToken = this.consumeKeyword('for');
    const node = new ControlStructureNode(ControlType.FOR, startToken.line, startToken.column);

    this.consumePunctuation('(');

    // Init (variable declaration or expression)
    if (!this.checkPunctuation(';')) {
      // Skip init for now - could be variable decl or expression
      this.skipUntil(';');
    }
    this.consumePunctuation(';');

    // Condition
    if (!this.checkPunctuation(';')) {
      node.condition = this.parseExpression();
    }
    this.consumePunctuation(';');

    // Update
    if (!this.checkPunctuation(')')) {
      // Skip update expression
      this.skipUntil(')');
    }
    this.consumePunctuation(')');

    node.body = this.parseBlockOrStatement();
    node.children = node.getChildren();

    return node;
  }

  /**
   * Parse while loop
   */
  private parseWhileLoop(): ControlStructureNode {
    const startToken = this.consumeKeyword('while');
    const node = new ControlStructureNode(ControlType.WHILE, startToken.line, startToken.column);

    this.consumePunctuation('(');
    node.condition = this.parseExpression();
    this.consumePunctuation(')');

    node.body = this.parseBlockOrStatement();
    node.children = node.getChildren();

    return node;
  }

  /**
   * Parse do-while loop
   */
  private parseDoWhileLoop(): ControlStructureNode {
    const startToken = this.consumeKeyword('do');
    const node = new ControlStructureNode(ControlType.DO_WHILE, startToken.line, startToken.column);

    node.body = this.parseBlockOrStatement();

    this.consumeKeyword('while');
    this.consumePunctuation('(');
    node.condition = this.parseExpression();
    this.consumePunctuation(')');
    this.consumeSemicolon();

    node.children = node.getChildren();
    return node;
  }

  /**
   * Parse return statement
   */
  private parseReturnStatement(): ReturnStatementNode {
    const startToken = this.consumeKeyword('return');
    const node = new ReturnStatementNode(startToken.line, startToken.column);

    if (!this.checkPunctuation(';') && !this.isAtEnd()) {
      node.argument = this.parseExpression();
      node.children = node.getChildren();
    }

    this.consumeSemicolon();
    return node;
  }

  /**
   * Parse block statement
   */
  private parseBlock(): BlockNode {
    const startToken = this.consumePunctuation('{');
    const node = new BlockNode(startToken.line, startToken.column);

    while (!this.checkPunctuation('}') && !this.isAtEnd()) {
      try {
        const stmt = this.parseStatement();
        if (stmt) node.statements.push(stmt);
      } catch (error) {
        console.warn('Error in block:', error);
        this.recoverFromError();
      }
    }

    this.consumePunctuation('}');
    node.children = node.statements;
    return node;
  }

  /**
   * Parse block or single statement
   */
  private parseBlockOrStatement(): BlockNode {
    if (this.checkPunctuation('{')) {
      return this.parseBlock();
    }
    
    // Wrap single statement in block
    const stmt = this.parseStatement();
    const block = new BlockNode(stmt?.line || 0, stmt?.column || 0);
    if (stmt) block.statements.push(stmt);
    block.children = block.statements;
    return block;
  }

  /**
   * Parse expression statement
   */
  private parseExpressionStatement(): ASTNode {
    const expr = this.parseExpression();
    this.consumeSemicolon();
    return expr;
  }

  /**
   * Parse expression with precedence
   */
  private parseExpression(): ExpressionNode | LiteralNode | IdentifierNode {
    return this.parseAssignment();
  }

  /**
   * Parse assignment expression
   */
  private parseAssignment(): ExpressionNode | LiteralNode | IdentifierNode {
    const left = this.parseEquality();

    if (this.matchOperator('=') || this.matchOperator('+=') || 
        this.matchOperator('-=') || this.matchOperator('*=') || 
        this.matchOperator('/=')) {
      const operator = this.previous().value;
      const right = this.parseAssignment();
      
      const node = new ExpressionNode(ExpressionType.ASSIGNMENT, left.line, left.column);
      node.operator = operator;
      node.left = left;
      node.right = right;
      node.children = node.getChildren();
      return node;
    }

    return left;
  }

  /**
   * Parse equality (==, !=, ===, !==)
   */
  private parseEquality(): ExpressionNode | LiteralNode | IdentifierNode {
    let left = this.parseComparison();

    while (this.matchOperator('==', '!=', '===', '!==')) {
      const operator = this.previous().value;
      const right = this.parseComparison();
      left = this.createBinaryExpression(left, operator, right);
    }

    return left;
  }

  /**
   * Parse comparison (<, >, <=, >=)
   */
  private parseComparison(): ExpressionNode | LiteralNode | IdentifierNode {
    let left = this.parseAddition();

    while (this.matchOperator('<', '>', '<=', '>=')) {
      const operator = this.previous().value;
      const right = this.parseAddition();
      left = this.createBinaryExpression(left, operator, right);
    }

    return left;
  }

  /**
   * Parse addition/subtraction
   */
  private parseAddition(): ExpressionNode | LiteralNode | IdentifierNode {
    let left = this.parseMultiplication();

    while (this.matchOperator('+', '-')) {
      const operator = this.previous().value;
      const right = this.parseMultiplication();
      left = this.createBinaryExpression(left, operator, right);
    }

    return left;
  }

  /**
   * Parse multiplication/division/modulo
   */
  private parseMultiplication(): ExpressionNode | LiteralNode | IdentifierNode {
    let left = this.parseUnary();

    while (this.matchOperator('*', '/', '%')) {
      const operator = this.previous().value;
      const right = this.parseUnary();
      left = this.createBinaryExpression(left, operator, right);
    }

    return left;
  }

  /**
   * Parse unary expressions
   */
  private parseUnary(): ExpressionNode | LiteralNode | IdentifierNode {
    if (this.matchOperator('!', '-', '++', '--')) {
      const operator = this.previous().value;
      const operand = this.parseUnary();
      const node = new ExpressionNode(ExpressionType.UNARY, operand.line, operand.column);
      node.operator = operator;
      node.operand = operand;
      node.children = node.getChildren();
      return node;
    }

    return this.parseCall();
  }

  /**
   * Parse function calls
   */
  private parseCall(): ExpressionNode | LiteralNode | IdentifierNode {
    let expr = this.parsePrimary();

    while (this.matchPunctuation('(')) {
      const args: ASTNode[] = [];
      
      if (!this.checkPunctuation(')')) {
        do {
          args.push(this.parseExpression());
        } while (this.matchPunctuation(','));
      }
      
      this.consumePunctuation(')');

      // Convert to call expression
      if (expr instanceof IdentifierNode) {
        const callNode = new ExpressionNode(ExpressionType.CALL, expr.line, expr.column);
        callNode.callee = expr.name; // Name is stored but ignored in comparison
        callNode.arguments = args;
        callNode.children = callNode.getChildren();
        expr = callNode;
      }
    }

    return expr;
  }

  /**
   * Parse primary expressions
   */
  private parsePrimary(): ExpressionNode | LiteralNode | IdentifierNode {
    // Literal
    if (this.match(TokenType.LITERAL)) {
      const token = this.previous();
      const node = new LiteralNode(token.line, token.column);
      node.value = this.parseLiteralValue(token.value);
      node.literalType = typeof node.value;
      return node;
    }

    // Identifier
    if (this.match(TokenType.IDENTIFIER)) {
      const token = this.previous();
      const node = new IdentifierNode(token.line, token.column);
      node.name = token.value;
      return node;
    }

    // Parenthesized expression
    if (this.matchPunctuation('(')) {
      const expr = this.parseExpression();
      this.consumePunctuation(')');
      return expr;
    }

    // Unknown - return identifier as fallback
    const token = this.advance();
    const node = new IdentifierNode(token.line, token.column);
    node.name = 'unknown';
    return node;
  }

  /**
   * Helper: Create binary expression
   */
  private createBinaryExpression(
    left: ASTNode, 
    operator: string, 
    right: ASTNode
  ): ExpressionNode {
    const node = new ExpressionNode(ExpressionType.BINARY, left.line, left.column);
    node.operator = operator;
    node.left = left;
    node.right = right;
    node.children = node.getChildren();
    return node;
  }

  /**
   * Helper: Parse literal value
   */
  private parseLiteralValue(value: string): string | number | boolean | null {
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    if (/^\d+$/.test(value)) return parseInt(value, 10);
    if (/^\d+\.\d+$/.test(value)) return parseFloat(value);
    
    // Remove quotes from strings
    if ((value.startsWith('"') && value.endsWith('"')) || 
        (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }
    
    return value;
  }

  /**
   * Helper: Parse type annotation
   */
  private parseType(): string {
    if (this.check(TokenType.IDENTIFIER) || this.check(TokenType.KEYWORD)) {
      return this.advance().value;
    }
    return 'any';
  }

  /**
   * Helper: Check if value is a type keyword
   */
  private isTypeKeyword(value: string): boolean {
    const types = ['int', 'float', 'double', 'string', 'boolean', 'bool', 
                   'void', 'any', 'number', 'char', 'byte', 'short', 'long'];
    return types.includes(value.toLowerCase());
  }

  // ===== Error Recovery =====

  /**
   * Recover from parse error by skipping to next statement boundary
   */
  private recoverFromError(): void {
    while (!this.isAtEnd()) {
      const token = this.peek();
      
      // Skip until we find a statement boundary
      if (token.type === TokenType.PUNCTUATION && 
          (token.value === ';' || token.value === '}')) {
        if (token.value === ';') {
          this.advance();
        }
        return;
      }
      
      // Also stop at keywords that start new statements
      if (token.type === TokenType.KEYWORD && 
          ['if', 'for', 'while', 'function', 'return', 'var', 'let', 'const'].includes(token.value)) {
        return;
      }
      
      this.advance();
    }
  }

  /**
   * Skip tokens until we find the target punctuation
   */
  private skipUntil(punct: string): void {
    while (!this.isAtEnd() && !this.checkPunctuation(punct)) {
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
    // Allow automatic semicolon insertion
  }
}
