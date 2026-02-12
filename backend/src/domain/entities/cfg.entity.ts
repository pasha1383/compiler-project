/**
 * Control Flow Graph (CFG) Domain Models
 * Represents execution paths and control flow of code
 */

/**
 * Types of control flow edges
 */
export enum EdgeType {
  SEQUENTIAL = 'sequential',    // Normal flow to next block
  CONDITIONAL_TRUE = 'true',    // If condition is true
  CONDITIONAL_FALSE = 'false',  // If condition is false (else branch)
  LOOP_ENTRY = 'loop_entry',    // Entering a loop
  LOOP_EXIT = 'loop_exit',      // Exiting a loop
  RETURN = 'return',            // Return statement
  JUMP = 'jump',                // Break, continue, goto
}

/**
 * Represents a basic block in CFG
 * A basic block is a sequence of instructions with single entry and exit points
 */
export interface BasicBlock {
  id: string;
  label: string;
  statements: string[];          // Simplified statement representations
  astNodes: any[];              // References to AST nodes
  isEntry: boolean;             // Is this the entry block?
  isExit: boolean;              // Is this an exit block?
  lineStart: number;
  lineEnd: number;
}

/**
 * Represents an edge between basic blocks
 */
export interface ControlFlowEdge {
  from: string;                 // Source block ID
  to: string;                   // Target block ID
  type: EdgeType;
  label?: string;               // Optional label (e.g., condition)
}

/**
 * Complete Control Flow Graph
 */
export interface ControlFlowGraph {
  blocks: Map<string, BasicBlock>;
  edges: ControlFlowEdge[];
  entryBlockId: string;
  exitBlockIds: string[];
  functionName?: string;
}

/**
 * CFG Container for entire program
 */
export interface ProgramCFG {
  functions: Map<string, ControlFlowGraph>;  // CFG for each function
  mainFlow: ControlFlowGraph;                 // Main program flow
  language: string;
  totalBlocks: number;
  totalEdges: number;
}

/**
 * Result of CFG comparison
 */
export interface CFGComparisonResult {
  similarity: number;           // 0-100 scale
  matchedBlocks: number;
  matchedEdges: number;
  totalBlocks: number;
  totalEdges: number;
  executionPathSimilarity: number;
  details: string;
}

/**
 * Represents an execution path through the CFG
 */
export interface ExecutionPath {
  blocks: string[];             // Sequence of block IDs
  edges: EdgeType[];            // Sequence of edge types
  pathHash: string;             // Hash for quick comparison
}
