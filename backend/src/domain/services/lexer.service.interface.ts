import { Token, TokenType, TokenizedCode } from '../entities/token.entity';

export interface ILexerService {
  tokenize(code: string, language: string): TokenizedCode;
}

export const LEXER_SERVICE = Symbol('LEXER_SERVICE');
