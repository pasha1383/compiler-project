// AST Node Types
export enum ASTNodeType {
  PROGRAM = 'program',
  FUNCTION_DEF = 'functionDef',
  IF_STMT = 'ifStmt',
  LOOP_STMT = 'loopStmt',
  VAR_DECL = 'varDecl',
  BLOCK = 'block',
  EXPRESSION = 'expression',
  CALL_EXPR = 'callExpr',
  BINARY_EXPR = 'binaryExpr',
  RETURN_STMT = 'returnStmt',
  ASSIGNMENT = 'assignment',
  IDENTIFIER = 'identifier',
  LITERAL = 'literal',
}

// Base AST Node interface
export interface ASTNode {
  type: ASTNodeType;
  children: ASTNode[];
  value?: string | number | boolean;
  line?: number;
  column?: number;
  // Extended properties for specific node types
  name?: string;
  operator?: string;
  callee?: string;
  arguments?: ASTNode[];
  left?: ASTNode;
  right?: ASTNode;
  params?: string[];
  body?: ASTNode;
  condition?: ASTNode;
  thenBranch?: ASTNode;
  elseBranch?: ASTNode;
  loopType?: 'for' | 'while' | 'doWhile' | 'forIn' | 'forOf';
  init?: ASTNode;
  update?: ASTNode;
  varType?: string;
  initializer?: ASTNode;
  statements?: ASTNode[];
}

// Specific node types
export interface ProgramNode extends ASTNode {
  type: ASTNodeType.PROGRAM;
  children: ASTNode[];
}

export interface FunctionDefNode extends ASTNode {
  type: ASTNodeType.FUNCTION_DEF;
  name: string;
  params: string[];
  body: BlockNode;
}

export interface IfStmtNode extends ASTNode {
  type: ASTNodeType.IF_STMT;
  condition: ASTNode;
  thenBranch: BlockNode;
  elseBranch?: BlockNode;
}

export interface LoopStmtNode extends ASTNode {
  type: ASTNodeType.LOOP_STMT;
  loopType: 'for' | 'while' | 'doWhile' | 'forIn' | 'forOf';
  condition?: ASTNode;
  init?: ASTNode;
  update?: ASTNode;
  body: BlockNode;
}

export interface VarDeclNode extends ASTNode {
  type: ASTNodeType.VAR_DECL;
  name: string;
  varType?: string;
  initializer?: ASTNode;
}

export interface BlockNode extends ASTNode {
  type: ASTNodeType.BLOCK;
  statements: ASTNode[];
}

export interface BinaryExprNode extends ASTNode {
  type: ASTNodeType.BINARY_EXPR;
  operator: string;
  left: ASTNode;
  right: ASTNode;
}

export interface CallExprNode extends ASTNode {
  type: ASTNodeType.CALL_EXPR;
  callee: string;
  arguments: ASTNode[];
}

export interface IdentifierNode extends ASTNode {
  type: ASTNodeType.IDENTIFIER;
  name: string;
}

export interface LiteralNode extends ASTNode {
  type: ASTNodeType.LITERAL;
  value: string | number | boolean;
}

// AST Container
export interface AST {
  root: ASTNode;
  language: string;
  nodeCount: number;
}

// Tree Edit Distance result
export interface TreeEditDistanceResult {
  distance: number;
  operations: EditOperation[];
}

export interface EditOperation {
  type: 'insert' | 'delete' | 'replace';
  node: ASTNode;
  cost: number;
}
