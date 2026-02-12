/**
 * Strictly Typed AST Domain Models
 * Represents the structure of code as a recursive tree
 */

export enum ASTNodeType {
  PROGRAM = 'program',
  
  // Declarations
  FUNCTION_DECLARATION = 'functionDeclaration',
  VARIABLE_DECLARATION = 'variableDeclaration',
  
  // Control Flow
  IF_STATEMENT = 'ifStatement',
  FOR_LOOP = 'forLoop',
  WHILE_LOOP = 'whileLoop',
  DO_WHILE_LOOP = 'doWhileLoop',
  
  // Statements
  BLOCK = 'block',
  RETURN_STATEMENT = 'returnStatement',
  EXPRESSION_STATEMENT = 'expressionStatement',
  ASSIGNMENT = 'assignment',
  
  // Expressions
  BINARY_EXPRESSION = 'binaryExpression',
  UNARY_EXPRESSION = 'unaryExpression',
  CALL_EXPRESSION = 'callExpression',
  IDENTIFIER = 'identifier',
  LITERAL = 'literal',
  MEMBER_EXPRESSION = 'memberExpression',
  
  // Special
  UNKNOWN = 'unknown',
}

/**
 * Base interface for all AST nodes
 */
export interface ASTNode {
  type: ASTNodeType;
  line: number;
  column: number;
  children: ASTNode[];
  // Extended properties for specific node types
  expression?: ASTNode;
}

/**
 * Root node of the AST
 */
export interface ProgramNode extends ASTNode {
  type: ASTNodeType.PROGRAM;
  body: ASTNode[]; // Top-level declarations/statements
}

/**
 * Function declaration node
 * Name is stored but ignored during structural comparison
 */
export interface FunctionDeclarationNode extends ASTNode {
  type: ASTNodeType.FUNCTION_DECLARATION;
  name: string; // Identifier name (ignored in comparison)
  params: string[]; // Parameter names (ignored in comparison)
  returnType?: string; // Type annotation if present
  body: BlockNode;
}

/**
 * Variable declaration node
 */
export interface VariableDeclarationNode extends ASTNode {
  type: ASTNodeType.VARIABLE_DECLARATION;
  kind: 'var' | 'let' | 'const'; // Declaration type
  name: string; // Variable name (ignored in comparison)
  varType?: string; // Type annotation
  initializer?: ExpressionNode; // Initial value
}

/**
 * Block statement - contains a list of statements
 */
export interface BlockNode extends ASTNode {
  type: ASTNodeType.BLOCK;
  statements: ASTNode[];
}

/**
 * Control Flow - If Statement
 */
export interface IfStatementNode extends ASTNode {
  type: ASTNodeType.IF_STATEMENT;
  condition: ExpressionNode;
  thenBlock: BlockNode;
  elseBlock?: BlockNode; // Optional else clause
}

/**
 * Control Flow - For Loop
 */
export interface ForLoopNode extends ASTNode {
  type: ASTNodeType.FOR_LOOP;
  init?: ASTNode; // Variable declaration or expression
  condition?: ExpressionNode;
  update?: ExpressionNode;
  body: BlockNode;
}

/**
 * Control Flow - While Loop
 */
export interface WhileLoopNode extends ASTNode {
  type: ASTNodeType.WHILE_LOOP;
  condition: ExpressionNode;
  body: BlockNode;
}

/**
 * Control Flow - Do-While Loop
 */
export interface DoWhileLoopNode extends ASTNode {
  type: ASTNodeType.DO_WHILE_LOOP;
  body: BlockNode;
  condition: ExpressionNode;
}

/**
 * Return statement
 */
export interface ReturnStatementNode extends ASTNode {
  type: ASTNodeType.RETURN_STATEMENT;
  argument?: ExpressionNode;
}

/**
 * Expression statement (expression followed by semicolon)
 */
export interface ExpressionStatementNode extends ASTNode {
  type: ASTNodeType.EXPRESSION_STATEMENT;
  expression: ExpressionNode;
}

/**
 * Assignment statement
 */
export interface AssignmentNode extends ASTNode {
  type: ASTNodeType.ASSIGNMENT;
  left: IdentifierNode | MemberExpressionNode; // Target
  operator: string; // =, +=, -=, etc.
  right: ExpressionNode;
}

/**
 * Base type for expressions
 */
export type ExpressionNode =
  | BinaryExpressionNode
  | UnaryExpressionNode
  | CallExpressionNode
  | IdentifierNode
  | LiteralNode
  | MemberExpressionNode;

/**
 * Binary expression (e.g., a + b, x > y)
 */
export interface BinaryExpressionNode extends ASTNode {
  type: ASTNodeType.BINARY_EXPRESSION;
  operator: string; // +, -, *, /, >, <, ===, etc.
  left: ExpressionNode;
  right: ExpressionNode;
}

/**
 * Unary expression (e.g., -x, !flag)
 */
export interface UnaryExpressionNode extends ASTNode {
  type: ASTNodeType.UNARY_EXPRESSION;
  operator: string; // -, !, ++, --, etc.
  operand: ExpressionNode;
  prefix: boolean;
}

/**
 * Function/method call expression
 */
export interface CallExpressionNode extends ASTNode {
  type: ASTNodeType.CALL_EXPRESSION;
  callee: string; // Function name (ignored in comparison)
  arguments: ExpressionNode[];
}

/**
 * Member expression (e.g., obj.property, arr[index])
 */
export interface MemberExpressionNode extends ASTNode {
  type: ASTNodeType.MEMBER_EXPRESSION;
  object: string; // Object name (ignored)
  property: string; // Property name (ignored)
  computed: boolean; // true for arr[index], false for obj.prop
}

/**
 * Identifier (variable/function name)
 */
export interface IdentifierNode extends ASTNode {
  type: ASTNodeType.IDENTIFIER;
  name: string; // Ignored in structural comparison
}

/**
 * Literal value (string, number, boolean, null)
 */
export interface LiteralNode extends ASTNode {
  type: ASTNodeType.LITERAL;
  value: string | number | boolean | null;
  raw: string; // Original text
}

/**
 * Unknown/unsupported node (for error recovery)
 */
export interface UnknownNode extends ASTNode {
  type: ASTNodeType.UNKNOWN;
  message: string;
}

/**
 * Container for complete AST with metadata
 */
export interface AST {
  root: ProgramNode;
  language: string;
  nodeCount: number;
  maxDepth: number;
}

/**
 * Result of AST comparison
 */
export interface ASTComparisonResult {
  similarity: number; // 0.0 to 1.0
  matchedNodes: number;
  totalNodes: number;
  details: string;
}

/**
 * Type guards for AST nodes
 */
export const ASTGuards = {
  isProgram: (node: ASTNode): node is ProgramNode => node.type === ASTNodeType.PROGRAM,
  isFunctionDeclaration: (node: ASTNode): node is FunctionDeclarationNode => 
    node.type === ASTNodeType.FUNCTION_DECLARATION,
  isVariableDeclaration: (node: ASTNode): node is VariableDeclarationNode => 
    node.type === ASTNodeType.VARIABLE_DECLARATION,
  isBlock: (node: ASTNode): node is BlockNode => node.type === ASTNodeType.BLOCK,
  isIfStatement: (node: ASTNode): node is IfStatementNode => node.type === ASTNodeType.IF_STATEMENT,
  isForLoop: (node: ASTNode): node is ForLoopNode => node.type === ASTNodeType.FOR_LOOP,
  isWhileLoop: (node: ASTNode): node is WhileLoopNode => node.type === ASTNodeType.WHILE_LOOP,
  isDoWhileLoop: (node: ASTNode): node is DoWhileLoopNode => node.type === ASTNodeType.DO_WHILE_LOOP,
  isReturnStatement: (node: ASTNode): node is ReturnStatementNode => 
    node.type === ASTNodeType.RETURN_STATEMENT,
  isBinaryExpression: (node: ASTNode): node is BinaryExpressionNode => 
    node.type === ASTNodeType.BINARY_EXPRESSION,
  isCallExpression: (node: ASTNode): node is CallExpressionNode => 
    node.type === ASTNodeType.CALL_EXPRESSION,
  isIdentifier: (node: ASTNode): node is IdentifierNode => node.type === ASTNodeType.IDENTIFIER,
  isLiteral: (node: ASTNode): node is LiteralNode => node.type === ASTNodeType.LITERAL,
  isControlFlow: (node: ASTNode): boolean => 
    node.type === ASTNodeType.IF_STATEMENT ||
    node.type === ASTNodeType.FOR_LOOP ||
    node.type === ASTNodeType.WHILE_LOOP ||
    node.type === ASTNodeType.DO_WHILE_LOOP,
};
