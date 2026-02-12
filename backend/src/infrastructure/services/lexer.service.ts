import { Injectable } from '@nestjs/common';
import { ILexerService } from '../../domain/services/lexer.service.interface';
import { Token, TokenType, TokenizedCode } from '../../domain/entities/token.entity';

@Injectable()
export class LexerService implements ILexerService {
  // Common keywords for popular programming languages
  private readonly keywords = new Set([
    // JavaScript/TypeScript
    'abstract', 'any', 'as', 'async', 'await', 'boolean', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'declare', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function', 'get', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'is', 'let', 'module', 'namespace', 'new', 'null', 'number', 'of', 'package', 'private', 'protected', 'public', 'readonly', 'require', 'return', 'set', 'static', 'string', 'super', 'switch', 'symbol', 'this', 'throw', 'true', 'try', 'type', 'typeof', 'undefined', 'var', 'void', 'while', 'with', 'yield',
    // Python
    'and', 'as', 'assert', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'exec', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'not', 'or', 'pass', 'print', 'raise', 'return', 'try', 'while', 'with', 'yield', 'True', 'False', 'None',
    // Java
    'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package', 'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'try', 'void', 'volatile', 'while', 'true', 'false', 'null',
    // C/C++
    'alignas', 'alignof', 'and', 'and_eq', 'asm', 'auto', 'bitand', 'bitor', 'bool', 'break', 'case', 'catch', 'char', 'char8_t', 'char16_t', 'char32_t', 'class', 'compl', 'concept', 'const', 'consteval', 'constexpr', 'const_cast', 'continue', 'co_await', 'co_return', 'co_yield', 'decltype', 'default', 'delete', 'do', 'double', 'dynamic_cast', 'else', 'enum', 'explicit', 'export', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'if', 'inline', 'int', 'long', 'mutable', 'namespace', 'new', 'noexcept', 'not', 'not_eq', 'nullptr', 'operator', 'or', 'or_eq', 'private', 'protected', 'public', 'register', 'reinterpret_cast', 'requires', 'return', 'short', 'signed', 'sizeof', 'static', 'static_assert', 'static_cast', 'struct', 'switch', 'template', 'this', 'thread_local', 'throw', 'true', 'try', 'typedef', 'typeid', 'typename', 'union', 'unsigned', 'using', 'virtual', 'void', 'volatile', 'wchar_t', 'while', 'xor', 'xor_eq',
  ]);

  // Common operators
  private readonly operators = new Set([
    '+', '-', '*', '/', '%', '++', '--', '==', '!=', '>', '<', '>=', '<=', '=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '&&', '||', '!', '&', '|', '^', '~', '<<', '>>', '>>>', '?.', '??', '...', '=>', '->', '.', '::', ':', '?', '#', '@',
  ]);

  tokenize(code: string, language: string): TokenizedCode {
    // Remove comments first
    const codeWithoutComments = this.removeComments(code, language);
    
    // Tokenize the code
    const tokens = this.performTokenization(codeWithoutComments);
    
    // Normalize tokens (remove whitespace, lowercase, etc.)
    const normalizedTokens = this.normalizeTokens(tokens);
    
    return {
      tokens,
      language,
      normalizedTokens,
    };
  }

  private removeComments(code: string, language: string): string {
    let result = code;
    
    // Remove single-line comments (// and #)
    result = result.replace(/\/\/.*$/gm, '');
    result = result.replace(/#.*$/gm, '');
    
    // Remove multi-line comments (/* */)
    result = result.replace(/\/\*[\s\S]*?\*\//g, '');
    
    // Remove Python docstrings (""" """ or ''' ''')
    if (language === 'python') {
      result = result.replace(/"""[\s\S]*?"""/g, '');
      result = result.replace(/'''[\s\S]*?'''/g, '');
    }
    
    return result;
  }

  private performTokenization(code: string): Token[] {
    const tokens: Token[] = [];
    let line = 1;
    let column = 1;
    let i = 0;
    
    while (i < code.length) {
      const char = code[i];
      const nextChar = code[i + 1] || '';
      
      // Track line and column
      if (char === '\n') {
        line++;
        column = 1;
        i++;
        continue;
      }
      
      // Skip carriage return
      if (char === '\r') {
        i++;
        continue;
      }
      
      // Whitespace
      if (/\s/.test(char)) {
        let value = '';
        const startColumn = column;
        while (i < code.length && /\s/.test(code[i]) && code[i] !== '\n') {
          value += code[i];
          column++;
          i++;
        }
        if (value.length > 0) {
          tokens.push({ type: TokenType.WHITESPACE, value, line, column: startColumn });
        }
        continue;
      }
      
      // String literals (single and double quotes)
      if (char === '"' || char === "'") {
        const quote = char;
        let value = quote;
        const startColumn = column;
        i++;
        column++;
        
        while (i < code.length && code[i] !== quote) {
          if (code[i] === '\\') {
            value += code[i];
            i++;
            column++;
          }
          value += code[i];
          i++;
          column++;
        }
        
        if (i < code.length) {
          value += code[i]; // closing quote
          i++;
          column++;
        }
        
        tokens.push({ type: TokenType.LITERAL, value, line, column: startColumn });
        continue;
      }
      
      // Numbers (integers and floats)
      if (/\d/.test(char)) {
        let value = '';
        const startColumn = column;
        
        while (i < code.length && (/\d/.test(code[i]) || code[i] === '.')) {
          value += code[i];
          i++;
          column++;
        }
        
        tokens.push({ type: TokenType.LITERAL, value, line, column: startColumn });
        continue;
      }
      
      // Identifiers and keywords
      if (/[a-zA-Z_]/.test(char)) {
        let value = '';
        const startColumn = column;
        
        while (i < code.length && /[a-zA-Z0-9_]/.test(code[i])) {
          value += code[i];
          i++;
          column++;
        }
        
        const type = this.keywords.has(value) ? TokenType.KEYWORD : TokenType.IDENTIFIER;
        tokens.push({ type, value, line, column: startColumn });
        continue;
      }
      
      // Operators (check 2-char operators first)
      const twoCharOp = char + nextChar;
      if (this.operators.has(twoCharOp)) {
        tokens.push({ type: TokenType.OPERATOR, value: twoCharOp, line, column });
        i += 2;
        column += 2;
        continue;
      }
      
      if (this.operators.has(char)) {
        tokens.push({ type: TokenType.OPERATOR, value: char, line, column });
        i++;
        column++;
        continue;
      }
      
      // Punctuation
      if (/[(){}\[\];,\.]/.test(char)) {
        tokens.push({ type: TokenType.PUNCTUATION, value: char, line, column });
        i++;
        column++;
        continue;
      }
      
      // Unknown character - skip it
      i++;
      column++;
    }
    
    return tokens;
  }

  private normalizeTokens(tokens: Token[]): string[] {
    // Filter out whitespace and comments, then normalize
    return tokens
      .filter(token => token.type !== TokenType.WHITESPACE && token.type !== TokenType.COMMENT)
      .map(token => {
        // Normalize identifiers to lowercase for comparison
        if (token.type === TokenType.IDENTIFIER) {
          return token.value.toLowerCase();
        }
        return token.value.toLowerCase();
      });
  }
}
