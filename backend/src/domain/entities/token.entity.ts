export enum TokenType {
  KEYWORD = 'keyword',
  IDENTIFIER = 'identifier',
  OPERATOR = 'operator',
  LITERAL = 'literal',
  PUNCTUATION = 'punctuation',
  WHITESPACE = 'whitespace',
  COMMENT = 'comment',
  NEWLINE = 'newline',
}

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

export interface TokenizedCode {
  tokens: Token[];
  language: string;
  normalizedTokens: string[];
}
