import { Injectable } from '@nestjs/common';
import { IParserService } from '../../domain/services/parser.service.interface';
import { Token, TokenType } from '../../domain/entities/token.entity';
import {
  AST,
  ASTNode,
  ASTNodeType,
  ProgramNode,
  FunctionDefNode,
  IfStmtNode,
  LoopStmtNode,
  VarDeclNode,
  BlockNode,
  BinaryExprNode,
  CallExprNode,
  IdentifierNode,
  LiteralNode,
} from '../../domain/entities/ast.entity';

@Injectable()
export class ParserService implements IParserService {
  private tokens: Token[] = [];
  private current = 0;
  private language = 'javascript';

  parse(tokens: Token[], language: string): AST {
    this.tokens = tokens.filter(t => t.type !== TokenType.WHITESPACE && t.type !== TokenType.COMMENT);
    this.current = 0;
    this.language = language;

    const statements: ASTNode[] = [];
    
    while (!this.isAtEnd()) {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
      }
    }

    const root: ProgramNode = {
      type: ASTNodeType.PROGRAM,
      children: statements,
    };

    return {
      root,
      language,
      nodeCount: this.countNodes(root),
    };
  }

  normalizeIdentifiers(ast: AST): AST {
    let idCounter = 0;
    const idMap = new Map<string, string>();

    const normalizeNode = (node: ASTNode): ASTNode => {
      const normalized: ASTNode = {
        ...node,
        children: node.children.map(normalizeNode),
      };

      // Normalize based on node type
      switch (node.type) {
        case ASTNodeType.IDENTIFIER:
          const valueKey = String(node.value!);
          if (!idMap.has(valueKey)) {
            idMap.set(valueKey, `VAR_${idCounter++}`);
          }
          normalized.value = idMap.get(valueKey);
          break;
        case ASTNodeType.VAR_DECL:
          const varDecl = normalized as VarDeclNode;
          if (!idMap.has(varDecl.name)) {
            idMap.set(varDecl.name, `VAR_${idCounter++}`);
          }
          varDecl.name = idMap.get(varDecl.name)!;
          if (varDecl.initializer) {
            varDecl.initializer = normalizeNode(varDecl.initializer);
          }
          break;
        case ASTNodeType.FUNCTION_DEF:
          const funcDef = normalized as FunctionDefNode;
          if (!idMap.has(funcDef.name)) {
            idMap.set(funcDef.name, `FUNC_${idCounter++}`);
          }
          funcDef.name = idMap.get(funcDef.name)!;
          // Normalize params
          funcDef.params = funcDef.params.map(() => `PARAM_${idCounter++}`);
          break;
        case ASTNodeType.CALL_EXPR:
          const callExpr = normalized as CallExprNode;
          if (idMap.has(callExpr.callee)) {
            callExpr.callee = idMap.get(callExpr.callee)!;
          }
          break;
      }

      return normalized;
    };

    return {
      root: normalizeNode(ast.root),
      language: ast.language,
      nodeCount: ast.nodeCount,
    };
  }

  private parseStatement(): ASTNode | null {
    if (this.isAtEnd()) return null;

    // Skip newlines
    while (this.match(TokenType.NEWLINE)) {
      // continue
    }

    if (this.isAtEnd()) return null;

    // Function definition
    if (this.checkKeyword('function')) {
      return this.parseFunctionDef();
    }

    // Variable declaration
    if (this.checkKeyword('var') || this.checkKeyword('let') || this.checkKeyword('const')) {
      return this.parseVarDecl();
    }

    // If statement
    if (this.checkKeyword('if')) {
      return this.parseIfStmt();
    }

    // Loop statements
    if (this.checkKeyword('for') || this.checkKeyword('while') || this.checkKeyword('do')) {
      return this.parseLoopStmt();
    }

    // Return statement
    if (this.checkKeyword('return')) {
      return this.parseReturnStmt();
    }

    // Expression statement
    return this.parseExpression();
  }

  private parseFunctionDef(): FunctionDefNode {
    this.consumeKeyword('function');
    
    const name = this.consume(TokenType.IDENTIFIER, 'Expected function name').value;
    
    this.consume(TokenType.PUNCTUATION, 'Expected "("');
    
    const params: string[] = [];
    if (!this.check(TokenType.PUNCTUATION) || this.peek().value !== ')') {
      do {
        if (this.check(TokenType.IDENTIFIER)) {
          params.push(this.advance().value);
        }
      } while (this.match(TokenType.PUNCTUATION) && this.previous().value === ',');
    }
    
    this.consume(TokenType.PUNCTUATION, 'Expected ")"');
    
    const body = this.parseBlock();

    return {
      type: ASTNodeType.FUNCTION_DEF,
      name,
      params,
      body,
      children: [body],
    };
  }

  private parseVarDecl(): VarDeclNode {
    const keyword = this.advance(); // var, let, or const
    
    const name = this.consume(TokenType.IDENTIFIER, 'Expected variable name').value;
    
    let initializer: ASTNode | undefined;
    if (this.match(TokenType.OPERATOR) && this.previous().value === '=') {
      initializer = this.parseExpression();
    }

    return {
      type: ASTNodeType.VAR_DECL,
      name,
      varType: keyword.value,
      initializer,
      children: initializer ? [initializer] : [],
    };
  }

  private parseIfStmt(): IfStmtNode {
    this.consumeKeyword('if');
    
    this.consume(TokenType.PUNCTUATION, 'Expected "("');
    const condition = this.parseExpression();
    this.consume(TokenType.PUNCTUATION, 'Expected ")"');
    
    const thenBranch = this.parseBlock();
    
    let elseBranch: BlockNode | undefined;
    if (this.checkKeyword('else')) {
      this.advance(); // consume 'else'
      if (this.checkKeyword('if')) {
        // else if - parse as nested if
        const elseIfStmt = this.parseIfStmt();
        elseBranch = {
          type: ASTNodeType.BLOCK,
          statements: [elseIfStmt],
          children: [elseIfStmt],
        };
      } else {
        elseBranch = this.parseBlock();
      }
    }

    const children: ASTNode[] = [condition, thenBranch];
    if (elseBranch) children.push(elseBranch);

    return {
      type: ASTNodeType.IF_STMT,
      condition,
      thenBranch,
      elseBranch,
      children,
    };
  }

  private parseLoopStmt(): LoopStmtNode {
    const loopKeyword = this.advance(); // for, while, do
    const loopType = loopKeyword.value as 'for' | 'while' | 'doWhile';

    let condition: ASTNode | undefined;
    let init: ASTNode | undefined;
    let update: ASTNode | undefined;

    if (loopType === 'for') {
      this.consume(TokenType.PUNCTUATION, 'Expected "("');
      
      // For loop init
      if (!this.check(TokenType.PUNCTUATION)) {
        const initStmt = this.parseStatement();
        if (initStmt) {
          init = initStmt;
        }
      }
      
      // Condition
      if (!this.check(TokenType.PUNCTUATION)) {
        condition = this.parseExpression();
      }
      
      // Update
      if (!this.check(TokenType.PUNCTUATION)) {
        update = this.parseExpression();
      }
      
      this.consume(TokenType.PUNCTUATION, 'Expected ")"');
    } else if (loopType === 'while') {
      this.consume(TokenType.PUNCTUATION, 'Expected "("');
      condition = this.parseExpression();
      this.consume(TokenType.PUNCTUATION, 'Expected ")"');
    }

    const body = this.parseBlock();

    const children: ASTNode[] = [body];
    if (condition) children.unshift(condition);
    if (init) children.unshift(init);
    if (update) children.push(update);

    return {
      type: ASTNodeType.LOOP_STMT,
      loopType,
      condition,
      init,
      update,
      body,
      children,
    };
  }

  private parseBlock(): BlockNode {
    this.consume(TokenType.PUNCTUATION, 'Expected "{"');
    
    const statements: ASTNode[] = [];
    while (!this.check(TokenType.PUNCTUATION) || this.peek().value !== '}') {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
      }
      if (this.isAtEnd()) break;
    }
    
    this.consume(TokenType.PUNCTUATION, 'Expected "}"');

    return {
      type: ASTNodeType.BLOCK,
      statements,
      children: statements,
    };
  }

  private parseReturnStmt(): ASTNode {
    this.advance(); // consume 'return'
    
    let value: ASTNode | undefined;
    if (!this.check(TokenType.NEWLINE) && !this.check(TokenType.PUNCTUATION)) {
      value = this.parseExpression();
    }

    return {
      type: ASTNodeType.RETURN_STMT,
      children: value ? [value] : [],
    };
  }

  private parseExpression(): ASTNode {
    return this.parseBinaryExpr();
  }

  private parseBinaryExpr(): ASTNode {
    let left = this.parsePrimary();

    while (this.match(TokenType.OPERATOR)) {
      const operator = this.previous().value;
      const right = this.parsePrimary();
      
      left = {
        type: ASTNodeType.BINARY_EXPR,
        operator,
        left,
        right,
        children: [left, right],
      };
    }

    return left;
  }

  private parsePrimary(): ASTNode {
    if (this.match(TokenType.LITERAL)) {
      return {
        type: ASTNodeType.LITERAL,
        value: this.previous().value,
        children: [],
      };
    }

    if (this.match(TokenType.IDENTIFIER)) {
      const name = this.previous().value;
      
      // Function call
      if (this.match(TokenType.PUNCTUATION) && this.previous().value === '(') {
        const args: ASTNode[] = [];
        
        if (!this.check(TokenType.PUNCTUATION) || this.peek().value !== ')') {
          do {
            args.push(this.parseExpression());
          } while (this.match(TokenType.PUNCTUATION) && this.previous().value === ',');
        }
        
        this.consume(TokenType.PUNCTUATION, 'Expected ")"');
        
        return {
          type: ASTNodeType.CALL_EXPR,
          callee: name,
          arguments: args,
          children: args,
        };
      }
      
      return {
        type: ASTNodeType.IDENTIFIER,
        name,
        value: name,
        children: [],
      };
    }

    if (this.match(TokenType.PUNCTUATION) && this.previous().value === '(') {
      const expr = this.parseExpression();
      this.consume(TokenType.PUNCTUATION, 'Expected ")"');
      return expr;
    }

    // Unknown - skip
    this.advance();
    return {
      type: ASTNodeType.IDENTIFIER,
      name: 'unknown',
      value: 'unknown',
      children: [],
    };
  }

  // Helper methods
  private check(type: TokenType): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private checkKeyword(keyword: string): boolean {
    if (this.isAtEnd()) return false;
    const token = this.peek();
    return token.type === TokenType.KEYWORD && token.value === keyword;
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

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.current >= this.tokens.length;
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private consume(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    throw new Error(`${message} at position ${this.current}`);
  }

  private consumeKeyword(keyword: string): Token {
    if (this.checkKeyword(keyword)) return this.advance();
    throw new Error(`Expected '${keyword}' at position ${this.current}`);
  }

  private countNodes(node: ASTNode): number {
    let count = 1;
    for (const child of node.children) {
      count += this.countNodes(child);
    }
    return count;
  }
}
