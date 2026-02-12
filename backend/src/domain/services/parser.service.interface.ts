import { Token } from '../entities/token.entity';
import { AST } from '../entities/ast.entity';

export interface IParserService {
  parse(tokens: Token[], language: string): AST;
  /**
   * Normalize identifiers in AST (for comparison purposes)
   * Replaces all variable/function names with generic placeholders
   */
  normalizeIdentifiers(ast: AST): AST;
}

export const PARSER_SERVICE = Symbol('PARSER_SERVICE');
