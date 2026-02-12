import { Injectable } from '@nestjs/common';
import {
  ControlFlowGraph,
  BasicBlock,
  ControlFlowEdge,
  EdgeType,
  ProgramCFG,
  CFGComparisonResult,
  ExecutionPath,
} from '../../domain/entities/cfg.entity';

/**
 * CFG Comparator - Compares Control Flow Graphs
 * 
 * Algorithm:
 * 1. Extract execution paths from both CFGs
 * 2. Compare path patterns (sequences of edge types)
 * 3. Compare basic block structures
 * 4. Calculate weighted similarity score
 */
@Injectable()
export class CfgComparator {
  
  /**
   * Compare two program CFGs
   */
  compare(cfg1: ProgramCFG, cfg2: ProgramCFG): CFGComparisonResult {
    console.log('=== CFG COMPARATOR START ===');
    console.log('CFG 1 - Blocks:', cfg1.totalBlocks, 'Edges:', cfg1.totalEdges);
    console.log('CFG 2 - Blocks:', cfg2.totalBlocks, 'Edges:', cfg2.totalEdges);

    // Compare main flow
    const mainFlowResult = this.compareControlFlowGraph(cfg1.mainFlow, cfg2.mainFlow);
    
    // Compare function flows if they exist
    let functionResults: CFGComparisonResult[] = [];
    for (const [funcName, funcCFG1] of cfg1.functions) {
      const funcCFG2 = cfg2.functions.get(funcName);
      if (funcCFG2) {
        functionResults.push(this.compareControlFlowGraph(funcCFG1, funcCFG2));
      }
    }

    // Calculate overall similarity
    const totalBlocks = cfg1.totalBlocks + cfg2.totalBlocks;
    const totalEdges = cfg1.totalEdges + cfg2.totalEdges;
    
    let totalMatchedBlocks = mainFlowResult.matchedBlocks;
    let totalMatchedEdges = mainFlowResult.matchedEdges;
    let pathSimilarities = [mainFlowResult.executionPathSimilarity];
    
    for (const result of functionResults) {
      totalMatchedBlocks += result.matchedBlocks;
      totalMatchedEdges += result.matchedEdges;
      pathSimilarities.push(result.executionPathSimilarity);
    }

    // Average the path similarities
    const avgPathSimilarity = pathSimilarities.length > 0
      ? pathSimilarities.reduce((a, b) => a + b, 0) / pathSimilarities.length
      : 0;

    // Combined score: 50% block match, 30% edge match, 20% path similarity
    const blockScore = totalBlocks > 0 ? (totalMatchedBlocks * 2 / totalBlocks) * 100 : 100;
    const edgeScore = totalEdges > 0 ? (totalMatchedEdges * 2 / totalEdges) * 100 : 100;
    const pathScore = avgPathSimilarity;

    const finalSimilarity = Math.round(
      (blockScore * 0.5) + (edgeScore * 0.3) + (pathScore * 0.2)
    );

    console.log('Block Score:', blockScore.toFixed(2));
    console.log('Edge Score:', edgeScore.toFixed(2));
    console.log('Path Score:', pathScore.toFixed(2));
    console.log('Final Similarity:', finalSimilarity);
    console.log('=== CFG COMPARATOR END ===');

    return {
      similarity: finalSimilarity,
      matchedBlocks: totalMatchedBlocks,
      matchedEdges: totalMatchedEdges,
      totalBlocks,
      totalEdges,
      executionPathSimilarity: Math.round(avgPathSimilarity),
      details: `Blocks: ${totalMatchedBlocks}/${totalBlocks}, Edges: ${totalMatchedEdges}/${totalEdges}, Path similarity: ${Math.round(avgPathSimilarity)}%`,
    };
  }

  /**
   * Compare two control flow graphs
   */
  private compareControlFlowGraph(cfg1: ControlFlowGraph, cfg2: ControlFlowGraph): CFGComparisonResult {
    // Extract execution paths from both
    const paths1 = this.extractExecutionPaths(cfg1);
    const paths2 = this.extractExecutionPaths(cfg2);

    // Compare execution paths
    const pathSimilarity = this.compareExecutionPaths(paths1, paths2);

    // Compare basic blocks
    const blockMatches = this.compareBasicBlocks(cfg1, cfg2);

    // Compare edges
    const edgeMatches = this.compareEdges(cfg1, cfg2);

    const totalBlocks = cfg1.blocks.size + cfg2.blocks.size;
    const totalEdges = cfg1.edges.length + cfg2.edges.length;

    return {
      similarity: 0, // Will be calculated by caller
      matchedBlocks: blockMatches,
      matchedEdges: edgeMatches,
      totalBlocks,
      totalEdges,
      executionPathSimilarity: pathSimilarity,
      details: '',
    };
  }

  /**
   * Extract all execution paths from CFG
   */
  private extractExecutionPaths(cfg: ControlFlowGraph): ExecutionPath[] {
    const paths: ExecutionPath[] = [];
    const visited = new Set<string>();

    const dfs = (blockId: string, currentPath: string[], currentEdges: EdgeType[]) => {
      if (visited.has(blockId)) {
        // Cycle detected - save current path
        paths.push({
          blocks: [...currentPath],
          edges: [...currentEdges],
          pathHash: this.hashPath(currentPath, currentEdges),
        });
        return;
      }

      visited.add(blockId);
      currentPath.push(blockId);

      const outgoingEdges = cfg.edges.filter(e => e.from === blockId);

      if (outgoingEdges.length === 0 || blockId === cfg.exitBlockIds[0]) {
        // End of path
        paths.push({
          blocks: [...currentPath],
          edges: [...currentEdges],
          pathHash: this.hashPath(currentPath, currentEdges),
        });
      } else {
        for (const edge of outgoingEdges) {
          currentEdges.push(edge.type);
          dfs(edge.to, currentPath, currentEdges);
          currentEdges.pop();
        }
      }

      currentPath.pop();
      visited.delete(blockId);
    };

    dfs(cfg.entryBlockId, [], []);
    return paths;
  }

  /**
   * Compare execution paths
   */
  private compareExecutionPaths(paths1: ExecutionPath[], paths2: ExecutionPath[]): number {
    if (paths1.length === 0 && paths2.length === 0) return 100;
    if (paths1.length === 0 || paths2.length === 0) return 0;

    const hashes1 = new Set(paths1.map(p => p.pathHash));
    const hashes2 = new Set(paths2.map(p => p.pathHash));

    // Find matching paths
    let matches = 0;
    for (const hash of hashes1) {
      if (hashes2.has(hash)) {
        matches++;
      }
    }

    // Compare edge type sequences
    const edgeSequences1 = paths1.map(p => p.edges.join(','));
    const edgeSequences2 = paths2.map(p => p.edges.join(','));
    
    let edgeMatches = 0;
    for (const seq of edgeSequences1) {
      if (edgeSequences2.includes(seq)) {
        edgeMatches++;
      }
    }

    const maxPaths = Math.max(paths1.length, paths2.length);
    const pathScore = (matches / maxPaths) * 100;
    const edgeScore = (edgeMatches / maxPaths) * 100;

    // Combine scores
    return Math.round((pathScore * 0.6) + (edgeScore * 0.4));
  }

  /**
   * Compare basic blocks
   */
  private compareBasicBlocks(cfg1: ControlFlowGraph, cfg2: ControlFlowGraph): number {
    let matches = 0;
    
    for (const [id1, block1] of cfg1.blocks) {
      for (const [id2, block2] of cfg2.blocks) {
        if (this.blocksAreEquivalent(block1, block2)) {
          matches++;
          break;
        }
      }
    }

    return matches;
  }

  /**
   * Check if two basic blocks are equivalent
   */
  private blocksAreEquivalent(block1: BasicBlock, block2: BasicBlock): boolean {
    // Compare number of statements
    if (block1.statements.length !== block2.statements.length) {
      return false;
    }

    // Compare statement types (ignoring actual values)
    for (let i = 0; i < block1.statements.length; i++) {
      const stmt1 = block1.statements[i].split('_')[0]; // Get base type
      const stmt2 = block2.statements[i].split('_')[0];
      if (stmt1 !== stmt2) {
        return false;
      }
    }

    return true;
  }

  /**
   * Compare edges
   */
  private compareEdges(cfg1: ControlFlowGraph, cfg2: ControlFlowGraph): number {
    let matches = 0;

    for (const edge1 of cfg1.edges) {
      for (const edge2 of cfg2.edges) {
        if (this.edgesAreEquivalent(edge1, edge2, cfg1, cfg2)) {
          matches++;
          break;
        }
      }
    }

    return matches;
  }

  /**
   * Check if two edges are equivalent
   */
  private edgesAreEquivalent(
    edge1: ControlFlowEdge,
    edge2: ControlFlowEdge,
    cfg1: ControlFlowGraph,
    cfg2: ControlFlowGraph
  ): boolean {
    // Must be same type
    if (edge1.type !== edge2.type) {
      return false;
    }

    // Get source and target blocks
    const fromBlock1 = cfg1.blocks.get(edge1.from);
    const fromBlock2 = cfg2.blocks.get(edge2.from);
    const toBlock1 = cfg1.blocks.get(edge1.to);
    const toBlock2 = cfg2.blocks.get(edge2.to);

    if (!fromBlock1 || !fromBlock2 || !toBlock1 || !toBlock2) {
      return false;
    }

    // Check if blocks are equivalent
    return this.blocksAreEquivalent(fromBlock1, fromBlock2) &&
           this.blocksAreEquivalent(toBlock1, toBlock2);
  }

  /**
   * Create hash for execution path
   */
  private hashPath(blocks: string[], edges: EdgeType[]): string {
    return `${blocks.length}:${edges.join('-')}`;
  }
}
