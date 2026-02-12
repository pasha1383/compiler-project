/**
 * Control Flow Graph (CFG) Domain Models
 * 
 * Represents execution paths and control flow of code using Basic Blocks.
 * This is the behavioral analysis layer that detects plagiarism based on
 * execution logic (loops, branches, jumps) regardless of syntax.
 */

import { ASTNode } from '../entities/ast-node.entity';

/**
 * Types of basic blocks in the CFG
 */
export enum BlockType {
  ENTRY = 'ENTRY',                    // Program/function entry point
  STATEMENT_GROUP = 'STATEMENT_GROUP', // Consecutive non-control statements
  CONDITION = 'CONDITION',            // If/while/for condition
  LOOP_HEADER = 'LOOP_HEADER',        // Loop condition check
  RETURN = 'RETURN',                  // Return statement
  EXIT = 'EXIT',                      // Program/function exit
}

/**
 * Types of control flow edges
 */
export enum EdgeLabel {
  NORMAL = 'NORMAL',                  // Normal sequential flow
  TRUE = 'TRUE',                      // Condition is true
  FALSE = 'FALSE',                    // Condition is false
  BACK = 'BACK',                      // Back edge for loops
}

/**
 * Represents a basic block in the CFG
 * A basic block is a sequence of instructions with:
 * - Single entry point
 * - Single exit point
 * - No internal jumps
 */
export class BasicBlock {
  constructor(
    public readonly id: string,
    public readonly type: BlockType,
    public statements: ASTNode[] = []
  ) {}

  /**
   * Add an AST node to this block
   */
  addStatement(node: ASTNode): void {
    this.statements.push(node);
  }

  /**
   * Get the number of statements in this block
   */
  get statementCount(): number {
    return this.statements.length;
  }

  /**
   * Check if this block is empty
   */
  isEmpty(): boolean {
    return this.statements.length === 0;
  }

  /**
   * Create a fingerprint of this block for comparison
   * Ignores specific IDs and variable names
   */
  fingerprint(): string {
    return `${this.type}[${this.statements.length}]`;
  }
}

/**
 * Represents a control flow edge between basic blocks
 */
export class CfgEdge {
  constructor(
    public readonly source: string,     // Source block ID
    public readonly target: string,     // Target block ID
    public readonly label: EdgeLabel    // Type of control flow
  ) {}

  /**
   * Create a unique identifier for this edge
   */
  get id(): string {
    return `${this.source}--${this.label}-->${this.target}`;
  }

  /**
   * Check if this edge represents a conditional branch
   */
  isConditional(): boolean {
    return this.label === EdgeLabel.TRUE || this.label === EdgeLabel.FALSE;
  }

  /**
   * Check if this is a back edge (loop)
   */
  isBackEdge(): boolean {
    return this.label === EdgeLabel.BACK;
  }

  /**
   * Create a normalized fingerprint for this edge
   * Used in N-Gram Edge Hashing algorithm
   * Format: SourceType_EdgeLabel_TargetType
   * Ignores specific block IDs
   */
  fingerprint(sourceType: BlockType, targetType: BlockType): string {
    return `${sourceType}_${this.label}_${targetType}`;
  }
}

/**
 * Complete Control Flow Graph
 * Represents the entire control flow of a function or program
 */
export class ControlFlowGraph {
  public blocks: Map<string, BasicBlock> = new Map();
  public edges: CfgEdge[] = [];
  public entryBlockId: string | null = null;
  public exitBlockIds: string[] = [];

  /**
   * Add a basic block to the graph
   */
  addBlock(block: BasicBlock): void {
    this.blocks.set(block.id, block);
  }

  /**
   * Add an edge to the graph
   */
  addEdge(edge: CfgEdge): void {
    this.edges.push(edge);
  }

  /**
   * Get a block by ID
   */
  getBlock(id: string): BasicBlock | undefined {
    return this.blocks.get(id);
  }

  /**
   * Get the entry block
   */
  getEntryBlock(): BasicBlock | undefined {
    if (this.entryBlockId) {
      return this.blocks.get(this.entryBlockId);
    }
    return undefined;
  }

  /**
   * Get all outgoing edges from a block
   */
  getOutgoingEdges(blockId: string): CfgEdge[] {
    return this.edges.filter(edge => edge.source === blockId);
  }

  /**
   * Get all incoming edges to a block
   */
  getIncomingEdges(blockId: string): CfgEdge[] {
    return this.edges.filter(edge => edge.target === blockId);
  }

  /**
   * Calculate Cyclomatic Complexity
   * Formula: E - N + 2P (where P is number of connected components)
   * For a single function: E - N + 2
   */
  getCyclomaticComplexity(): number {
    const e = this.edges.length;
    const n = this.blocks.size;
    return e - n + 2;
  }

  /**
   * Get the total number of blocks
   */
  get blockCount(): number {
    return this.blocks.size;
  }

  /**
   * Get the total number of edges
   */
  get edgeCount(): number {
    return this.edges.length;
  }

  /**
   * Generate all edge fingerprints for N-Gram comparison
   * Returns a set of normalized edge signatures
   */
  generateEdgeFingerprints(): Set<string> {
    const fingerprints = new Set<string>();
    
    for (const edge of this.edges) {
      const sourceBlock = this.blocks.get(edge.source);
      const targetBlock = this.blocks.get(edge.target);
      
      if (sourceBlock && targetBlock) {
        const fingerprint = edge.fingerprint(sourceBlock.type, targetBlock.type);
        fingerprints.add(fingerprint);
      }
    }
    
    return fingerprints;
  }
}

/**
 * Container for multiple CFGs (entire program)
 */
export class ProgramCFG {
  public functions: Map<string, ControlFlowGraph> = new Map();
  public mainFlow: ControlFlowGraph = new ControlFlowGraph();
  public language: string = '';

  /**
   * Add a function CFG
   */
  addFunction(name: string, cfg: ControlFlowGraph): void {
    this.functions.set(name, cfg);
  }

  /**
   * Get total blocks across all CFGs
   */
  get totalBlocks(): number {
    let total = this.mainFlow.blockCount;
    for (const cfg of this.functions.values()) {
      total += cfg.blockCount;
    }
    return total;
  }

  /**
   * Get total edges across all CFGs
   */
  get totalEdges(): number {
    let total = this.mainFlow.edgeCount;
    for (const cfg of this.functions.values()) {
      total += cfg.edgeCount;
    }
    return total;
  }

  /**
   * Get total cyclomatic complexity
   */
  get totalCyclomaticComplexity(): number {
    let total = this.mainFlow.getCyclomaticComplexity();
    for (const cfg of this.functions.values()) {
      total += cfg.getCyclomaticComplexity();
    }
    return total;
  }
}

/**
 * Result of CFG comparison
 */
export interface CFGComparisonResult {
  similarity: number;              // 0-100 scale
  edgeJaccardScore: number;        // Jaccard similarity of edge fingerprints
  cyclomaticComplexityScore: number; // Comparison of complexity metrics
  matchedFingerprints: number;     // Number of matching edge fingerprints
  totalFingerprintsA: number;      // Total fingerprints in graph A
  totalFingerprintsB: number;      // Total fingerprints in graph B
  details: string;                 // Detailed description
}
