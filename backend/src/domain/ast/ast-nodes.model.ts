/**
 * AST Node Architecture with Structural Fingerprinting
 * 
 * Each node can generate a fingerprint that represents its structure
 * while ignoring user-defined names (variables, functions, etc.)
 */

export enum NodeType {
  PROGRAM = 'program',
  FUNCTION_DECLARATION = 'function_declaration',
  VARIABLE_DECLARATION = 'variable_declaration',
  CONTROL_STRUCTURE = 'control_structure',
  BLOCK = 'block',
  EXPRESSION = 'expression',
  IDENTIFIER = 'identifier',
  LITERAL = 'literal',
  RETURN_STATEMENT = 'return_statement',
  UNKNOWN = 'unknown',
}

export enum ControlType {
  IF = 'if',
  ELSE = 'else',
  FOR = 'for',
  WHILE = 'while',
  DO_WHILE = 'do_while',
}

export enum ExpressionType {
  BINARY = 'binary',
  UNARY = 'unary',
  CALL = 'call',
  MEMBER = 'member',
  ASSIGNMENT = 'assignment',
  LITERAL = 'literal',
  IDENTIFIER = 'identifier',
}

/**
 * Abstract base class for all AST nodes
 */
export abstract class ASTNode {
  abstract readonly type: NodeType;
  children: ASTNode[] = [];
  line: number = 0;
  column: number = 0;

  constructor(line: number = 0, column: number = 0) {
    this.line = line;
    this.column = column;
  }

  /**
   * Generate a structural fingerprint that ignores user-defined names
   * This is the key to detecting renamed variable plagiarism
   */
  abstract fingerprint(): string;

  /**
   * Get all children nodes for traversal
   */
  getChildren(): ASTNode[] {
    return this.children;
  }

  /**
   * Count total nodes in this subtree
   */
  countNodes(): number {
    let count = 1;
    for (const child of this.children) {
      count += child.countNodes();
    }
    return count;
  }
}

/**
 * Root node of the AST
 */
export class ProgramNode extends ASTNode {
  readonly type = NodeType.PROGRAM;
  body: ASTNode[] = [];

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
    this.children = this.body;
  }

  fingerprint(): string {
    return `PROGRAM[${this.body.length}]`;
  }
}

/**
 * Function declaration
 * Function name is IGNORED in fingerprint (renaming detection)
 */
export class FunctionDeclarationNode extends ASTNode {
  readonly type = NodeType.FUNCTION_DECLARATION;
  name: string = ''; // Function name - IGNORED in comparison
  returnType: string = '';
  parameters: VariableDeclarationNode[] = [];
  body: BlockNode | null = null;

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
  }

  getChildren(): ASTNode[] {
    const children: ASTNode[] = [...this.parameters];
    if (this.body) children.push(this.body);
    return children;
  }

  fingerprint(): string {
    // Function name is NOT included - allows detecting renamed functions
    // Only structure: return type and parameter count
    const paramTypes = this.parameters.map(p => p.variableType).join(',');
    return `FUNC[${this.returnType}](${paramTypes})`;
  }
}

/**
 * Variable declaration
 * Variable name is IGNORED, but type and initial value are included
 */
export class VariableDeclarationNode extends ASTNode {
  readonly type = NodeType.VARIABLE_DECLARATION;
  name: string = ''; // Variable name - IGNORED
  variableType: string = '';
  initializer: ASTNode | null = null;
  isConstant: boolean = false;

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
    if (this.initializer) {
      this.children = [this.initializer];
    }
  }

  getChildren(): ASTNode[] {
    return this.initializer ? [this.initializer] : [];
  }

  fingerprint(): string {
    // Variable name is NOT included
    // Include type and whether it has an initializer
    const init = this.initializer ? this.initializer.fingerprint() : 'NO_INIT';
    const constStr = this.isConstant ? 'CONST' : 'VAR';
    return `${constStr}_${this.variableType}=${init}`;
  }
}

/**
 * Control structure (if, for, while, etc.)
 */
export class ControlStructureNode extends ASTNode {
  readonly type = NodeType.CONTROL_STRUCTURE;
  controlType: ControlType = ControlType.IF;
  condition: ASTNode | null = null;
  body: BlockNode | null = null;
  elseBody: BlockNode | null = null; // For if-else

  constructor(controlType: ControlType, line: number = 0, column: number = 0) {
    super(line, column);
    this.controlType = controlType;
  }

  getChildren(): ASTNode[] {
    const children: ASTNode[] = [];
    if (this.condition) children.push(this.condition);
    if (this.body) children.push(this.body);
    if (this.elseBody) children.push(this.elseBody);
    return children;
  }

  fingerprint(): string {
    // Only control type matters - conditions are compared recursively
    return `CTRL_${this.controlType.toUpperCase()}`;
  }
}

/**
 * Block of statements { ... }
 */
export class BlockNode extends ASTNode {
  readonly type = NodeType.BLOCK;
  statements: ASTNode[] = [];

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
    this.children = this.statements;
  }

  fingerprint(): string {
    return `BLOCK[${this.statements.length}]`;
  }
}

/**
 * Expression node (binary operations, function calls, etc.)
 */
export class ExpressionNode extends ASTNode {
  readonly type = NodeType.EXPRESSION;
  expressionType: ExpressionType = ExpressionType.BINARY;
  operator: string = '';
  left: ASTNode | null = null;
  right: ASTNode | null = null;
  operand: ASTNode | null = null; // For unary
  callee: string = ''; // For function calls - IGNORED
  arguments: ASTNode[] = []; // For function calls

  constructor(expressionType: ExpressionType, line: number = 0, column: number = 0) {
    super(line, column);
    this.expressionType = expressionType;
  }

  getChildren(): ASTNode[] {
    const children: ASTNode[] = [];
    if (this.left) children.push(this.left);
    if (this.right) children.push(this.right);
    if (this.operand) children.push(this.operand);
    children.push(...this.arguments);
    return children;
  }

  fingerprint(): string {
    switch (this.expressionType) {
      case ExpressionType.BINARY:
        return `BIN_OP[${this.operator}]`;
      case ExpressionType.UNARY:
        return `UNARY_OP[${this.operator}]`;
      case ExpressionType.CALL:
        // Function name is NOT included, only argument count
        return `CALL[${this.arguments.length}]`;
      case ExpressionType.MEMBER:
        return 'MEMBER_ACCESS';
      case ExpressionType.ASSIGNMENT:
        return `ASSIGN[${this.operator}]`;
      default:
        return `EXPR_${this.expressionType}`;
    }
  }
}

/**
 * Literal value (number, string, boolean)
 */
export class LiteralNode extends ASTNode {
  readonly type = NodeType.LITERAL;
  value: string | number | boolean | null = null;
  literalType: string = '';

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
  }

  fingerprint(): string {
    // Include the actual literal value for precise matching
    // But normalize it (e.g., all numbers become 'NUM')
    if (typeof this.value === 'number') {
      return 'LIT_NUM';
    } else if (typeof this.value === 'string') {
      return 'LIT_STR';
    } else if (typeof this.value === 'boolean') {
      return `LIT_BOOL_${this.value}`;
    }
    return 'LIT_NULL';
  }
}

/**
 * Identifier (variable/function reference)
 * Name is IGNORED completely
 */
export class IdentifierNode extends ASTNode {
  readonly type = NodeType.IDENTIFIER;
  name: string = '';

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
  }

  fingerprint(): string {
    // Name is completely ignored - just mark as identifier
    return 'ID';
  }
}

/**
 * Return statement
 */
export class ReturnStatementNode extends ASTNode {
  readonly type = NodeType.RETURN_STATEMENT;
  argument: ASTNode | null = null;

  constructor(line: number = 0, column: number = 0) {
    super(line, column);
    if (this.argument) {
      this.children = [this.argument];
    }
  }

  getChildren(): ASTNode[] {
    return this.argument ? [this.argument] : [];
  }

  fingerprint(): string {
    const hasArg = this.argument ? 'WITH_ARG' : 'VOID';
    return `RETURN_${hasArg}`;
  }
}

/**
 * Unknown node for error recovery
 */
export class UnknownNode extends ASTNode {
  readonly type = NodeType.UNKNOWN;
  message: string = '';

  constructor(message: string = '', line: number = 0, column: number = 0) {
    super(line, column);
    this.message = message;
  }

  fingerprint(): string {
    return 'UNKNOWN';
  }
}

/**
 * Complete AST with metadata
 */
export interface AST {
  root: ProgramNode;
  language: string;
  totalNodes: number;
}

/**
 * Comparison result
 */
export interface ASTComparisonResult {
  similarity: number; // 0-100 scale
  matchedNodes: number;
  totalNodesA: number;
  totalNodesB: number;
  alignmentScore: number;
  details: string;
}
